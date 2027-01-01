// k13.mjs — Glimmertal, Korrekturen B24, B25, B26 und B27 in einer echten Partie zu zweit (A Computer und Gastgeberin, B Tablet und Gast).
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8113 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k13.mjs [hand] [einladen-a] [einladen-b] [bild] [schritt]
//
//   hand         jede Gabe in der Hand beider Geräte (B24), erste Ecke des Formstabs, Leiste ohne „0“, Karte ohne Probestollen (B27)
//   einladen-a   A stößt nacheinander alles an, B bekommt je eine Meldung (B25), dabei zwei Freundschaftsstufen auf einmal (B26). einladen-b umgekehrt
//   bild         Meldung, Pfeil und Zeile der Gabe in allen vier Formaten
//   schritt      Handy hochkant in sechs Größen ohne Einladung: Ein Schritt mit drei Sätzen liegt mit keiner Gabe auf einer Fläche (B24),
//                in den beiden üblichen Größen auch nicht mit dem höchsten Hinweis samt zweiter Zeile (H16)
// Das Bett nimmt eine Figur ab 12 Uhr auf (H17), die Meldung dazu kommt vor 18 Uhr.
import fs from 'node:fs';
import path from 'node:path';
import { answerFigure, assertServer, closeAll, devApp, launch, mod, openContext, runDir, sleep, tally } from '../lib.mjs';
import { WIN, connect, dbg, loaded, sameLive, stateIs, until, way } from './1i-licht-mess.mjs';
import { aim, face } from './2i-hof-hilfen.mjs';
import { chooseGift, closeJournal, lookAt, openJournal, statusText, stride } from './6i-hilfen.mjs';
import { open, playedWorld } from '../szenen/welt.mjs';

const { encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { travelCells } = await import(mod('glimmer/sim/story.js'));
const { FRIEND_UNLOCKS } = await import(mod('glimmer/content/people/unlocks.js'));
const { STORY_CHAPTERS } = await import(mod('glimmer/content/catalog.js'));
const { personDef } = await import(mod('glimmer/content/people/index.js'));
await assertServer();
const only = process.argv.slice(2);
const run = runDir('k13', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally(), J = JSON.stringify, logs = [], metrics = {};
const browser = await launch();
const NAMES = { 1: 'Lena', 2: 'Tom' };
const FORMATS = { computer: [1280, 800], tablet: [1180, 820], quer: [844, 390], hoch: [390, 844] };
const ABILITY = Object.fromEntries(['thread', 'formstab', 'wasserform', 'steinruf', 'lichtsaat', 'freiform'].map((id) => [id, { from: 'prolog' }]));
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 76 });
const key = (p, code) => p.page.keyboard.press(code).then(() => sleep(250));
const tap = (p, sel) => { const n = p.page.locator(`${WIN} ${sel}`).first(); return p.tablet ? n.tap() : n.click(); };
const text = (p, sel) => p.page.evaluate(([w, s]) => { const e = document.querySelector(`${w} ${s}`); return e?.getClientRects().length ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, [WIN, sel]);
const strip = (p) => text(p, '[data-glim-gift]');
const hint = (p) => text(p, '[data-glim-hint]');
const hand = (p) => dbg(p, (d) => d.gift());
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
  await A.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: 'k13.world', mimeType: 'application/json', buffer: Buffer.from(encodeWorld(world)) });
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

// ---------- B24 und B27: Gaben in der Hand ----------
const TROUGH = [-13, 20, -30];
function handWorld() {
  const s = playedWorld('prolog', 'frei', { hour: 9, names: NAMES }), [a, b] = open(s).ids;
  s.blockEdits.push({ pos: TROUGH, blockId: 'block.trough' }, { pos: [-14, 20, -35], blockId: 'block.bed' });
  s.actors[a].pos = [-13.5, 20, -32.5];
  s.actors[b].pos = [-13.5, 20, -33.6];
  s.records.ability = { ...ABILITY };
  for (const id of [a, b]) s.records.inventory[id] = { items: { 'block.plank': 40, 'block.stone': 40, 'item.feed': 5 }, bar: ['block.plank', 'block.stone', 'block.lantern', null, null, null, null, null, null] };
  return sorted(s);
}
await part('hand', handWorld, async (A, B) => {
  const KEYS = { formstab: ['Formstab', 'setzt die erste Ecke', 'baut ab'], wasserform: ['Wasserform', 'setzt eine Quelle', 'nimmt sie fort'], steinruf: ['Steinruf', 'hebt', 'senkt'],
    lichtsaat: ['Lichtsaat', 'pflanzt auf Gras oder Erde', 'nimmt sie auf'], freiform: ['Freies Formen', 'wählt eine Ecke', 'verwirft die Auswahl'] };
  for (const p of [A, B]) {
    const [place, brk] = p.tablet ? ['Fläche „Setzen“', 'Fläche „Abbauen“'] : ['Rechtsklick', 'Linksklick'];
    for (const [id, [name, one, two]] of Object.entries(KEYS)) {
      await chooseGift(p, id);
      const line = await settle(() => strip(p), (x) => x.includes(name));
      t.check(`B24 · ${p.tag} · ${name}: Name, beide Tasten, „Ablegen“`, line.startsWith(name) && line.includes(`${place} ${one}`) && line.includes(`${brk} ${two}`) && line.includes('Ablegen'), J(line));
      if (p.tablet) t.check(`B24 · ${p.tag} · ${name}: keine Taste auf dem Tablet`, !/klick/.test(line), J(line));
      const hits = (await touching(p, '[data-glim-gift]'));
      t.check(`B24 · ${p.tag} · ${name}: Zeile frei von Flächen und Anzeigen`, !hits.length, J(hits));
      const box = await p.page.locator(`${WIN} [data-glim-gift] [data-act="freeform-drop"], ${WIN} [data-glim-gift] button`).last().boundingBox();
      t.check(`B24 · ${p.tag} · ${name}: „Ablegen“ ist mindestens 48 × 48`, box.width >= 48 && box.height >= 48, J(box));
      if (['steinruf', 'freiform'].includes(id)) await shot(p, `zeile-${id}-${p.tag}`);
      await p.page.locator(`${WIN} [data-glim-gift] button`).filter({ hasText: 'Ablegen' })[p.tablet ? 'tap' : 'click']();
      t.check(`B24 · ${p.tag} · ${name}: der Knopf legt ab`, !!await until(p, (d) => !d.gift().gift && !d.gift().form) && await settle(() => strip(p), (x) => !x) === '');
    }
    // Am Ziel gilt „Benutzen“
    await chooseGift(p, 'steinruf');
    await aim(p, TROUGH);
    t.check(`B24 · ${p.tag} · mit Steinruf am Trog steht „Füttern“`, (await settle(() => hint(p), (x) => x.includes('Füttern'))).includes('Füttern'), J(await hint(p)));
    await shot(p, `steinruf-trog-${p.tag}`);
    const ole = await until(p, (d) => { const x = d.people().find((q) => q.id === 'ole'); return x?.activity === 'work' ? x.pos : null; }, null, 120000);
    await face(p, [ole[0], ole[1] + 1.05, ole[2]]);
    t.check(`B24 · ${p.tag} · mit Steinruf am Bewohner steht „Ansprechen“`, (await settle(() => hint(p), (x) => x.includes('Ansprechen'))).includes('Ansprechen'), J(await hint(p)));
    await aim(p, [-13, 19, -36]);
    // Von selbst ablegen
    await key(p, 'Digit3');
    t.check(`B24 · ${p.tag} · Taste 3 legt ab`, (await hand(p)).gift === null);
    if (p.tablet) {
      await chooseGift(p, 'steinruf'); await tap(p, '.glim-hud-slot[data-slot="1"]'); await sleep(200);
      t.check(`B24 · ${p.tag} · ein Tipp auf die Leiste legt ab`, (await hand(p)).gift === null);
      await chooseGift(p, 'formstab'); await tap(p, '.glim-hud-slot[data-slot="1"]'); await sleep(200);
      t.check(`B24 · ${p.tag} · der Formstab bleibt beim Leistenwechsel an`, (await hand(p)).form === true);
    } else {
      await chooseGift(p, 'steinruf'); await p.page.mouse.move(640, 420); await p.page.mouse.wheel(0, 120); await sleep(300);
      t.check(`B24 · ${p.tag} · das Mausrad legt ab`, (await hand(p)).gift === null);
      await chooseGift(p, 'steinruf'); await key(p, 'Escape');
      t.check(`B24 · ${p.tag} · Esc legt zuerst die Gabe ab`, (await hand(p)).gift === null && await stateIs(p, 'playing', 300));
      const menu = p.page.locator(`${WIN} .glim-panel [data-act="menu"]`), opens = () => settle(() => menu.count(), Boolean, 1500);
      const resume = async () => { await p.page.locator(`${WIN} .glim-panel [data-act="resume"]`).click(); await menu.waitFor({ state: 'detached' }); await stateIs(p, 'playing'); };
      await key(p, 'Escape');
      t.check(`B24 · ${p.tag} · das zweite Esc öffnet das Menü, auch gleich danach`, !!await opens());
      if (await menu.count()) await resume();
      // Gefangene Maus: Der Browser gibt sie bei Esc frei und meldet die Taste je nach Browser davor, danach oder gar nicht
      const catchMouse = async () => {
        await chooseGift(p, 'steinruf');
        for (let i = 0; i < 6 && !await p.page.evaluate(() => !!document.pointerLockElement); i++) { await sleep(i ? 600 : 50); await p.page.mouse.click(640, 420); await sleep(300); }
        if (!await p.page.evaluate(() => !!document.pointerLockElement)) throw new Error('Maus nicht gefangen');
      };
      for (const how of ['Freigabe, dann Taste', 'nur Freigabe', 'nur Taste']) {
        await catchMouse();
        const at = await p.page.evaluate((how) => {
          const press = () => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true, cancelable: true }));
          if (how === 'nur Taste') { press(); return Date.now(); }
          return new Promise((done) => {
            document.addEventListener('pointerlockchange', () => { if (how !== 'nur Freigabe') press(); done(Date.now()); }, { once: true });
            document.exitPointerLock();
          });
        }, how);
        await sleep(120);
        const one = { gift: (await hand(p)).gift, menu: await menu.count() };
        t.check(`B24 · ${p.tag} · gefangene Maus, ${how}: ein Druck auf Esc legt nur die Gabe ab`, one.gift === null && !one.menu, J(one));
        const gap = await p.page.evaluate((at) => Date.now() - at, at);
        await p.page.keyboard.press('Escape');
        t.check(`B24 · ${p.tag} · gefangene Maus, ${how}: der zweite Druck öffnet das Menü`, !!await opens() && gap < 400, `${gap} ms danach`);
        if (await menu.count()) await resume();
      }
      await catchMouse();
      await p.page.evaluate(() => { document.hasFocus = () => false; document.exitPointerLock(); });
      t.check(`B24 · ${p.tag} · Fensterwechsel gibt die Maus frei: Das Menü geht auf, die Gabe bleibt`, !!await opens() && (await hand(p)).gift === 'steinruf', J(await hand(p)));
      await p.page.evaluate(() => { delete document.hasFocus; });
      if (await menu.count()) await resume();
      await chooseGift(p, 'formstab'); await key(p, 'Digit2');
      t.check(`B24 · ${p.tag} · der Formstab bleibt beim Leistenwechsel an`, (await hand(p)).form === true);
    }
    // B27: erste Ecke verwerfen
    const spot = p.tablet ? [-15, 19, -36] : [-12, 19, -35];
    await lookAt(p, [spot[0] + 0.5, spot[1] + 1, spot[2] + 0.5]);
    await sleep(300);
    const rev = await dbg(p, (d) => d.sim.readState().blockEdits.length);
    await dbg(p, (d) => d.act('place'));
    const line = await settle(() => strip(p), (x) => x.includes('Zweite Ecke'));
    t.check(`B27 · ${p.tag} · nach der ersten Ecke nennt die Zeile die zweite und das Verwerfen`, /Zweite Ecke setzen.*verwirft die erste/.test(line) && !!(await hand(p)).corner, J(line));
    await shot(p, `formstab-ecke-${p.tag}`);
    await dbg(p, (d) => d.act('break')); await sleep(500);
    const now = await hand(p);
    t.check(`B27 · ${p.tag} · Abbauen verwirft die erste Ecke und baut nichts ab`, now.form && now.corner === null && await dbg(p, (d) => d.sim.readState().blockEdits.length) === rev, J(now));
    await dbg(p, (d) => d.act('place'));
    await until(p, (d) => d.gift().corner);
    await chooseGift(p, 'steinruf');
    // B27: Leiste ohne „0“
    const slots = await p.page.evaluate((w) => [...document.querySelectorAll(`${w} .glim-hud-slot`)].map((s) => ({ block: s.dataset.block, count: s.querySelector('.glim-hud-count')?.textContent ?? null, empty: s.classList.contains('is-empty'), label: s.getAttribute('aria-label') })), WIN);
    t.check(`B27 · ${p.tag} · die aufgebrauchte Laterne ist blass und ohne „0“`, slots[2].block === 'block.lantern' && slots[2].empty && slots[2].count === null && /aufgebraucht/.test(slots[2].label) && !slots.some((s) => s.count === '0'), J(slots.slice(0, 3)));
    // B27: Karte
    await openJournal(p, 'map');
    const pins = await p.page.locator(`${WIN} [data-view="journal"][data-open="true"]`).innerText() + await p.page.evaluate((w) => [...document.querySelectorAll(`${w} [data-view="journal"] [aria-label], ${w} [data-view="journal"] [title]`)].map((e) => `${e.getAttribute('aria-label')} ${e.title}`).join('|'), WIN);
    t.check(`B27 · ${p.tag} · die Karte kennt Lindhain und keinen Probestollen`, pins.includes('Lindhain') && !pins.includes('Probestollen'));
    await shot(p, `karte-${p.tag}`);
    await closeJournal(p);
  }
  // Schlafen: am nächsten Morgen ist die Hand frei. Beide halten noch Steinruf
  t.check('B24 · beide halten vor dem Schlafen eine Gabe', (await hand(A)).gift === 'steinruf' && (await hand(B)).gift === 'steinruf');
  const day = await dbg(A, (d) => d.day());
  await dbg(A, (d) => d.setClock(d.tick() + (20 * 60 - (d.time().hour * 60 + d.time().minute % 60)) * 20));
  await until(B, (d) => d.time().hour >= 18, null, 20000);
  await dbg(A, (d) => d.request('rest.start', { pos: [-14, 20, -35] }));
  await until(A, (d, id) => Object.keys(d.records().rest).length > 0, null, 5000);
  t.check('B24 · Hinlegen legt die Gabe ab, nur auf dem eigenen Gerät', (await hand(A)).gift === null && (await hand(B)).gift === 'steinruf', J([await hand(A), await hand(B), await dbg(A, (d) => d.lastResult())]));
  metrics.schlafen = { day };
});

// ---------- B25 und B26: Einladungen ----------
/** Festtag um zwölf auf dem Marktplatz. Die Figur host (0 oder 1) steht dort mit Tisch und Bett, die andere neun Blöcke weiter. */
function inviteWorld(host) {
  const s = playedWorld('prolog', 'frei', { day: 12, hour: 12, names: NAMES });
  const w = open(s), who = w.ids[host], other = w.ids[1 - host], market = w.village.marketAt();
  const get = (p) => w.world.getBlock(...p);
  const at = travelCells(get, w.blocks, market, 8);
  const away = [[0, 9], [9, 0], [-9, 0], [0, -9]].map(([x, z]) => travelCells(get, w.blocks, [market[0] + x, market[1], market[2] + z], 1)?.[0])
    .find((c) => c && Math.hypot(c[0] - at[0][0], c[2] - at[0][2]) < 9.8 && Math.hypot(c[0] - market[0], c[2] - market[2]) > 6.5);
  if (!at || !away) throw new Error('kein Platz am Markt');
  const near = at.slice(1).filter((c) => c.join() !== market.join());
  const table = near.at(-1), bed = near.at(-2);
  s.blockEdits.push({ pos: table, blockId: 'block.table' }, { pos: bed, blockId: 'block.bed' });
  s.actors[who].pos = [at[0][0] + 0.5, at[0][1], at[0][2] + 0.5];
  s.actors[other].pos = [away[0] + 0.5, away[1], away[2] + 0.5];
  const ghosts = [];
  for (let y = 0; y < 3; y++) for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) {
    const c = [at[0][0] + x, at[0][1] + y, at[0][2] + z];
    if (Math.max(Math.abs(x), Math.abs(z)) >= 2 && get(c) === 'block.air' && ![table, bed].some((q) => q[0] === c[0] && q[2] === c[2])) ghosts.push(c);
  }
  s.records.ability = { ...ABILITY };
  for (const id of w.ids) {
    s.records.inventory[id] = { items: { 'block.plank': 40, 'item.food.leek_pie': 3 }, bar: ['block.plank', 'item.food.leek_pie', null, null, null, null, null, null, null] };
    s.records.energy = { ...s.records.energy, [id]: { value: 40, max: 100 } };
  }
  s.records.villageReputation = { hedda: { value: 2 }, ole: { value: 2 } };      // das Fest bringt beiden das dritte Herz
  return Object.assign(sorted(s), { probe: { table, bed, ghosts: ghosts.slice(0, 12) } });
}
/** Merkt sich in der Seite jede neue Meldung über die andere und jede Meldung oben. */
const watch = (p) => p.page.evaluate((w) => {
  window.__inv = []; window.__says = [];
  const inv = document.querySelector(`${w} [data-glim-invite]`), says = document.querySelector(`${w} .glim-hud-status`);
  const look = () => {
    const id = inv.hidden ? '' : inv.dataset.id;
    if (id !== (window.__inv.at(-1)?.id ?? '')) window.__inv.push({ id, at: Date.now(), text: inv.innerText });
    const say = says.classList.contains('is-on') ? says.textContent : '';
    if (say !== (window.__says.at(-1)?.text ?? '')) window.__says.push({ text: say, at: Date.now() });
  };
  new MutationObserver(look).observe(inv, { attributes: true, childList: true, subtree: true });
  new MutationObserver(look).observe(says, { attributes: true, childList: true, subtree: true });
}, WIN);
const seen = (p, id) => p.page.evaluate((id) => window.__inv.filter((x) => x.id === id), id);
const clock = (p) => p.page.evaluate(() => Date.now());
for (const [host, name] of [[0, 'einladen-a'], [1, 'einladen-b']]) {
  let probe;
  await part(name, () => { const { probe: x, ...s } = inviteWorld(host); probe = x; return s; }, async (...pair) => {
    const me = pair[host], you = pair[1 - host], who = NAMES[host + 1];
    await watch(me); await watch(you);
    const ask = (p, kind, payload) => dbg(p, (d, [k, x]) => d.request(k, x), [kind, payload]);
    const quiet = (p) => settle(() => text(p, '[data-glim-invite]'), (x) => !x, 14000);
    async function check(id, want, act, tag = id) {
      const before = (await seen(you, id)).length;
      const from = await clock(me);
      await act();
      const got = await settle(() => seen(you, id), (x) => x.length > before, 4000);
      const ms = got.length > before ? got.at(-1).at - from : null;
      t.check(`B25 · ${name} · ${id}: Meldung auf dem anderen Gerät in unter einer Sekunde`, ms !== null && ms < 1000, `${ms} ms${ms === null ? ` ${J(await dbg(me, (d) => d.lastResult()))}` : ''}`);
      const says = await text(you, '[data-glim-invite]');
      t.check(`B25 · ${name} · ${id}: Wortlaut mit Name und Bedienung`, says === want, J(says));
      t.check(`B25 · ${name} · ${id}: verdeckt keine Fläche und keine Anzeige`, !(await touching(you, '[data-glim-invite]')).length, J(await touching(you, '[data-glim-invite]')));
      await shot(you, `${name}-${tag}`);
      (metrics.ms ??= {})[`${name}-${tag}`] = ms;
    }
    const [G, R] = you.tablet ? ['Fläche „Geste“', 'Fläche „Annehmen“'] : ['Taste G', 'Taste R'];
    // Umarmen aus der Ferne: Die Meldung sagt, was fehlt, und bleibt trotz G stehen
    const answer = () => (you.tablet ? tap(you, '.glim-touch-btn[data-act="gesture"]').then(() => sleep(250)) : key(you, 'KeyG'));
    const wheel = () => dbg(you, (d) => d.views().gestures);
    const home = await dbg(you, (d) => d.me().pos), goal = await dbg(me, (d) => d.me().pos);
    const invite = () => dbg(me, (d) => d.gesture('hug'));
    await check('gesture', `${who} möchte dich umarmen. Geh näher hin, dann ${G}.`, invite, 'gesture-fern');
    await answer(); await answer();
    t.check(`B25 · ${name} · zu weit weg: G lässt die Meldung stehen und öffnet kein Rad`, (await text(you, '[data-glim-invite]')).includes('Geh näher hin') && !await wheel()
      && await dbg(you, (d) => !d.records().gesture[d.actorId]));
    await quiet(you);
    // Nah genug: ein Druck genügt
    await stride(you, goal, { near: 2 });
    await check('gesture', `${who} möchte dich umarmen. ${G}`, invite);
    await answer();
    const hug = await until(you, (d) => Object.values(d.records().gesture).filter((g) => g.kind === 'hug' && g.with).length === 2, null, 3000);
    t.check(`B25 · ${name} · G antwortet ohne Rad, und die Umarmung kommt zustande`, !!hug && !await wheel(), J(await dbg(you, (d) => d.records().gesture)));
    t.check(`B25 · ${name} · mit der Umarmung geht die Meldung`, await settle(() => text(you, '[data-glim-invite]'), (x) => !x, 1000) === '');
    await sleep(2500);
    await stride(you, home);
    // Zehn Vorschläge
    const sounds = () => dbg(you, (d) => d.audio().sounds.played['story.agree'] || 0);
    const rang = await sounds();
    const eye = await dbg(me, (d) => d.me().pos);
    await lookAt(you, eye.map((v, i) => v + [0, 1, 0][i]));
    await check('ghost', `${who} schlägt etwas vor. ${R} nimmt es an.`, () => ask(me, 'ghost.set', { pos: probe.ghosts[0], blockId: 'block.plank' }));
    for (const pos of probe.ghosts.slice(1, 10)) { await until(me, (d) => !d.pending()); await ask(me, 'ghost.set', { pos, blockId: 'block.plank' }); await sleep(120); }
    const all = await until(you, (d) => Object.keys(d.records().ghost).length === 10, null, 5000);
    t.check(`B25 · ${name} · zehn Vorschläge geben eine Meldung und einen Klang`, !!all && (await seen(you, 'ghost')).length === 1 && await sounds() === rang + 1, J([await seen(you, 'ghost'), await sounds() - rang]));
    t.check(`B25 · ${name} · liegt der Vorschlag im Bild, zeigt kein Pfeil`, !await text(you, '[data-glim-guide]') && await you.page.locator(`${WIN} [data-glim-guide]`).isHidden());
    const back = await dbg(you, (d) => d.me());
    await dbg(you, (d, yaw) => d.look(yaw, 0), back.yaw + Math.PI);
    await sleep(400);
    const guide = you.page.locator(`${WIN} [data-glim-guide]`);
    t.check(`B25 · ${name} · mit dem Rücken dazu zeigt ein Pfeil zur Seite`, await guide.isVisible().catch(() => false) || !await guide.evaluate((e) => e.hidden), await guide.getAttribute('data-turn'));
    t.check(`B25 · ${name} · der Pfeil verdeckt keine Fläche`, !(await touching(you, '[data-glim-guide] i')).length, J(await touching(you, '[data-glim-guide] i')));
    await shot(you, `${name}-pfeil`);
    if (you.tablet) await tap(you, '.glim-touch-btn[data-act="accept"]'); else await key(you, 'KeyR');
    t.check(`B25 · ${name} · mit dem Annehmen gehen Meldung und Pfeil`, await settle(() => text(you, '[data-glim-invite]'), (x) => !x, 3000) === '' && await guide.evaluate((e) => e.hidden));
    // Essen am Tisch
    await until(me, (d) => !d.pending());
    await check('meal', `${who} isst gerade. Iss mit!`, () => ask(me, 'food.eat', { itemId: 'item.food.leek_pie', pos: probe.table }));
    // Bett vor 18 Uhr: ersetzt die Meldung zum Essen
    await until(me, (d) => !d.pending());
    await check('rest', `${who} möchte bis morgen ausruhen.`, () => ask(me, 'rest.start', { pos: probe.bed }));
    await until(me, (d) => !d.pending());
    await ask(me, 'rest.stop', {});
    t.check(`B25 · ${name} · beim Aufstehen geht die Meldung`, await settle(() => text(you, '[data-glim-invite]'), (x) => !x, 3000) === '');
    // Fest, dazu zwei Freundschaftsstufen auf einmal
    await until(me, (d) => !d.pending());
    await check('festival', `${who} feiert schon mit. Komm auf den Marktplatz.`, () => ask(me, 'village.festival', {}));
    const texts = ['hedda', 'ole'].map((id) => `${personDef(id).name}: ${FRIEND_UNLOCKS.find((u) => u.personId === id && u.reputation === 3).text}`);
    await settle(() => statusText(you), (x) => texts.includes(x));
    t.check(`B26 · ${name} · der Satz liegt auf keiner Anzeige`, !(await touching(you, '.glim-hud-status')).length, J(await touching(you, '.glim-hud-status')));
    await shot(you, `${name}-freundschaft`);
    await sleep(28000);                       // bei der Ersten steht davor, was zum Fest noch fehlt (G21)
    for (const p of pair) {
      const says = (await p.page.evaluate(() => window.__says));
      const shown = says.map((x, i) => ({ ...x, ms: (says[i + 1]?.at ?? Infinity) - x.at })).filter((x) => texts.includes(x.text));
      t.check(`B26 · ${name} · ${p.tag}: beide Stufen stehen nacheinander je acht Sekunden mit Person und Satz`, shown.length === 2 && new Set(shown.map((x) => x.text)).size === 2 && shown.every((x) => x.ms > 7000 && x.ms < 9500), J(shown));
    }
    t.check(`B25 · ${name} · die eigene Figur liest nie eine Meldung über sich`, (await me.page.evaluate(() => window.__inv.map((x) => x.text).join())).includes(who) === false, J(await me.page.evaluate(() => window.__inv)));
  });
}

// ---------- Bilder in allen Formaten ----------
await part('bild', () => { const { probe, ...s } = inviteWorld(0); s.probe = undefined; delete s.probe; globalThis.__ghost = probe.ghosts; return s; }, async (A, B) => {
  await chooseGift(B, 'freiform'); await sleep(200);
  let n = 0;
  for (const gift of ['formstab', 'wasserform', 'steinruf', 'lichtsaat', 'freiform']) {
    await chooseGift(B, gift);
    if (!(await hand(B)).gift && !(await hand(B)).form) await chooseGift(B, gift);
    for (const [name, [width, height]] of Object.entries(FORMATS)) {
      if (name === 'computer') continue;                 // B ist ein Gerät mit Touch, den Computer zeigen die Teile oben
      await B.page.setViewportSize({ width, height }); await sleep(700);
      if (name === 'quer') {                                 // seit k19 (B15) bittet das Handy quer ums Drehen
        t.check(`Bild · ${gift} · quer: „Bitte hochkant“ steht über allem`, await B.page.locator(`${WIN} .glim-turn`).count() === 1);
        await shot(B, `bild-${gift}-quer`);
        continue;
      }
      await dbg(A, (d) => d.request('ghost.clear', {})); await until(A, (d) => !d.pending());
      const past = await dbg(A, (d) => d.tick());
      await until(A, (d, x) => d.tick() - x > 205, past, 15000);
      await dbg(A, (d, pos) => d.request('ghost.set', { pos, blockId: 'block.plank' }), globalThis.__ghost[n++]);
      await dbg(B, (d) => d.look(d.me().yaw, 0));
      await settle(() => text(B, '[data-glim-invite]'), Boolean, 3000); await sleep(200);
      const hits = [await touching(B, '[data-glim-invite]'), await touching(B, '[data-glim-gift]'), await hint(B) ? await touching(B, '[data-glim-hint]') : []];
      t.check(`Bild · ${gift} · ${name}: Meldung, Hinweis am Fadenkreuz und Zeile der Gabe frei von Flächen und Anzeigen`, !hits.flat().length, J(hits));
      await shot(B, `bild-${gift}-${name}`);
      // Der längste Satz einer Freundschaftsstufe, mit und ohne Hinweis am Fadenkreuz (B26)
      const long = FRIEND_UNLOCKS.map((u) => `${personDef(u.personId).name}: ${u.text}`).sort((x, y) => y.length - x.length)[0];
      for (const at of [null, { text: 'Ansprechen · Fabius', control: 'use' }]) {
        await dbg(B, (d, [s, at]) => { d.hud.setHint(at); d.hud.setStatus(s, null, 4000); }, [long, at]);
        await sleep(300);
        const what = `Bild · ${gift} · ${name} · ${at ? 'mit' : 'ohne'} Hinweis`;
        const over = await touching(B, '.glim-hud-status'), row = await touching(B, '[data-glim-gift]');
        const reach = await B.page.evaluate((w) => { const e = [...document.querySelectorAll(`${w} [data-glim-gift] button`)].at(-1), r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }, WIN);
        t.check(`${what}: „Ablegen“ ist zu sehen und tippbar`, reach && !row.length, J(row));
        t.check(`${what}: der längste Satz einer Freundschaftsstufe liegt frei`, !over.length && (await statusText(B)) === long, J(over));
      }
      await shot(B, `bild-${gift}-${name}-satz`);
    }
    await B.page.setViewportSize({ width: 1180, height: 820 }); await sleep(500);
  }
});

// ---------- Schritt am Handy hochkant: keine Einladung, die ihn ausblendet ----------
// Auf den beiden kleinen Handys liegen schon Tagebuch und Flächen übereinander. Dort zählt nur, dass der Schritt nichts zusätzlich verdeckt.
const PHONES = [[390, 844], [375, 812], [430, 932], [390, 664], [360, 640], [320, 568]];
const PLAN_OF = { id: 'bp1', name: 'Gartenhaus mit Wintertür', size: [1, 1, 1], tick: 1, cells: [[0, 0, 0, 'block.stone']] };
await part('schritt', () => {
  const { probe, ...s } = inviteWorld(0);
  s.records.blueprint = { bp1: { ...PLAN_OF, by: open(s).ids[1] } };
  return s;
}, async (A, B) => {
  const { title, text: said } = STORY_CHAPTERS.daemmermoor.steps.find((s) => s.id === 'gabe');
  const long = FRIEND_UNLOCKS.map((u) => `${personDef(u.personId).name}: ${u.text}`).sort((x, y) => y.length - x.length)[0];
  // Die Partie ruft setStep nur, wenn sich der Schritt ändert. Die Richtung darunter kommt weiter aus dem Spiel.
  const setStep = (ready) => dbg(B, (d, v) => d.hud.setStep(v), { chapterId: 'daemmermoor', chapterName: 'Dämmermoor', id: 'gabe', index: 4, count: 5, title, text: said.both, role: null, control: 'use', ready, partner: NAMES[1] });
  await setStep('other');
  const seenParts = () => B.page.evaluate((w) => Object.fromEntries(['title', 'text', 'ready', 'way'].map((k) => {
    const e = document.querySelector(`${w} .glim-hud-step-${k}`), r = e?.getBoundingClientRect();
    return [k, !!r && r.width > 4 && r.height > 4];
  })), WIN);
  const box = (sel) => B.page.evaluate(([w, s]) => { const r = document.querySelector(`${w} ${s}`)?.getBoundingClientRect(); return r ? [r.left, r.top, r.right, r.bottom].map(Math.round) : null; }, [WIN, sel]);
  const LAID = 'freiform mit Bauwerk';
  for (const [width, height] of PHONES) {
    const size = `${width} × ${height}`, small = height < 700;
    await B.page.setViewportSize({ width, height }); await sleep(700);
    for (const gift of ['formstab', 'wasserform', 'steinruf', 'lichtsaat', 'freiform', LAID]) {
      const id = gift === LAID ? 'freiform' : gift;
      await chooseGift(B, id);
      if (!(await hand(B)).gift && !(await hand(B)).form) await chooseGift(B, id);
      if (gift === LAID) {
        await openJournal(B, 'blueprints');
        await tap(B, '[data-key="bp-pick-bp1"]');
        await closeJournal(B);
      } else if (id === 'freiform' && await settle(() => B.page.locator(`${WIN} [data-glim-gift]`).getAttribute('data-mode'), Boolean) === 'place') await tap(B, '[data-glim-gift] [data-act="copy"]');
      for (const [say, at] of [[false, false], [false, true], [true, false], [true, true]]) {
        await dbg(B, (d, [s, at]) => { d.hud.setHint(at); d.hud.setStatus(s, null, 4000); }, [say ? long : '', at ? { text: 'Ansprechen · Fabius', control: 'use' } : null]);
        await sleep(300);
        const what = `Schritt · ${size} · ${gift}${say ? ' · mit Meldung' : ''}${at ? ' · mit Hinweis' : ''}`;
        const on = await seenParts(), hits = on.title ? await touching(B, '.glim-hud-step') : [], row = small ? [] : await touching(B, '[data-glim-gift]');
        (metrics.schritt ??= {})[what] = { zeile: await box('[data-glim-gift]'), schritt: await box('.glim-hud-step'), geste: await box('.glim-touch-btn[data-act="gesture"]'), benutzen: await box('.glim-touch-btn[data-act="use"]'),
          zeigt: Object.keys(on).filter((k) => on[k]).join(' '), zeileTrifft: (await touching(B, '[data-glim-gift]')).join(' ') };
        t.check(`${what}: ${small ? 'der Schritt liegt' : 'Schritt und Zeile der Gabe liegen'} auf keiner Fläche und keiner Anzeige`, !hits.length && !row.length, J([hits, row]));
        if (!small) t.check(`${what}: Name und „bereit“ bleiben zu sehen`, on.title && on.ready, J(on));
        if (say === at) await shot(B, `schritt-${width}-${gift.replaceAll(' ', '-')}${say ? '-satz' : ''}`);
      }
      // Der Hinweis mit zweiter Zeile (H16) wächst nach oben, auf die Zeile der Gabe zu
      const both = ['390 × 844', '375 × 812'].includes(size) && ['lichtsaat', 'freiform'].includes(id);
      if (both) for (const say of [false, true]) {
        await dbg(B, (d, [s, h]) => { d.hud.setHint(h); d.hud.setStatus(s, null, 4000); }, [say ? long : '', { text: 'Ernten · Glimmerbeere', note: 'Nimm eine Glimmerbeere in die Hand.', control: 'use' }]);
        await sleep(300);
        const what = `Schritt · ${size} · ${gift}${say ? ' · mit Meldung' : ''} · Hinweis mit zweiter Zeile`;
        const near = await touching(B, '[data-glim-hint]'), row = await touching(B, '[data-glim-gift]'), at = await box('[data-glim-hint]');
        metrics.schritt[what] = { zeile: await box('[data-glim-gift]'), hinweis: at, schritt: await box('.glim-hud-step'), trifft: near.join(' ') };
        t.check(`${what}: ${say ? 'der Hinweis ist zu lesen' : 'beide Zeilen sind zu lesen'}, nichts liegt aufeinander`, (await hint(B)).includes('Ernten · Glimmerbeere') && (say || (await hint(B)).endsWith('Nimm eine Glimmerbeere in die Hand.')) && !near.length && !row.length, J([at, near, row]));
        await shot(B, `schritt-${width}-${gift.replaceAll(' ', '-')}-zeilen${say ? '-satz' : ''}`);
      }
      if (both) {
        await dbg(B, (d) => d.hud.setStatus('')); await sleep(300);
        t.check(`Schritt · ${size} · ${gift}: Geht die Meldung, ist die zweite Zeile wieder da`, (await hint(B)).endsWith('Nimm eine Glimmerbeere in die Hand.') && !(await touching(B, '[data-glim-hint]')).length, J(await hint(B)));
      }
      await dbg(B, (d) => { d.hud.setHint(null); d.hud.setStatus(''); });
      await tap(B, '[data-glim-gift] [data-act="drop"]');
      await until(B, (d) => !d.gift().gift && !d.gift().form); await sleep(200);
      const back = await seenParts();
      t.check(`Schritt · ${size} · ${gift}: nach dem Ablegen steht ${height < 600 ? 'der Schritt, wenn Platz ist,' : height < 800 ? 'der Schritt' : 'auch der Text'} wieder da und liegt auf keiner Fläche`, (height < 600 && !back.title) || (back.title && back.ready && (back.way || small) && (back.text || height < 800) && !(await touching(B, '.glim-hud-step')).length), J(back));
    }
    metrics.schritt[`${size} ohne Gabe`] = { schritt: await box('.glim-hud-step'), trifft: await touching(B, '.glim-hud-step') };
    await shot(B, `schritt-${width}-ohne`);
  }
  await B.page.setViewportSize({ width: 1180, height: 820 }); await sleep(500);
});

fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${J({ ...metrics, zeilen: t.lines }, null, 1)}\n`);
const failed = t.done(logs);
await closeAll(browser);
console.log(run.dir);
process.exit(failed ? 1 : 0);
