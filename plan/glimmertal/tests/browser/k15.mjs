// k15.mjs — Glimmertal, Korrekturen H19, H16, H18, H20, H17 und H22 in einer echten Partie zu zweit (A Computer und Gastgeberin, B Tablet und Gast).
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8115 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k15.mjs [abend] [bett] [wesen] [trog] [vorrang] [mittag] [tisch] [tablet] [karten-a] [karten-b] [kiste]
//
// abend: 13. Frühling kurz vor Mitternacht bis zum 1. Sommer, B lädt dazwischen neu · bett: Wer liegt, liest nichts · wesen: der ganze Weg zu zwei
// Funkelfüchsen, dazu Karte und Hinweis in vier Formaten · trog: Füllstand in Bild und Hinweis, Hunger am Morgen
// vorrang: Schaf und Fuchs vor dem Beet, Saat sät, Kanne gießt, sonst wird gestreichelt
// mittag: am Festtag um 12 Uhr hinlegen, Meldung und Karte in vier Formaten, 6 Uhr mit voller Kraft · tisch: beide satt am selben Tisch
// tablet: hochkant liegt kein Hinweis auf einer Fläche oder Anzeige, auch mit zwei Zeilen, langem Schritt, Meldung und Gabe
// karten: Kapitelende (Gespräch mit Jorin) und Morgen fallen zusammen, erst die eine Karte, dann die andere
// kiste: am Landeplatz die Kiste oder den Leuchtpunkt ansehen, der Hinweis nennt, was die Taste tut (G1)
import fs from 'node:fs';
import path from 'node:path';
import { answerFigure, assertServer, closeAll, devApp, launch, mod, openContext, runDir, sleep, tally } from '../lib.mjs';
import { WIN, connect, dbg, loaded, sameLive, stateIs, until, way } from './1i-licht-mess.mjs';
import { aim, face, panel } from './2i-hof-hilfen.mjs';
import { chooseGift } from './6i-hilfen.mjs';
import { say } from './dorf-hilfen.mjs';
import { open, playedWorld } from '../szenen/welt.mjs';

const { encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { findNote } = await import(mod('glimmer/sim/finds.js'));
const { tickAt } = await import(mod('glimmer/sim/clock.js'));
const { animalPose, petPose } = await import(mod('glimmer/content/farm.js'));
const { storyView, travelCells } = await import(mod('glimmer/sim/story.js'));
const { STORY_CHAPTERS } = await import(mod('glimmer/content/catalog.js'));
await assertServer();
const only = process.argv.slice(2);
const run = runDir('k15', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally(), J = JSON.stringify, logs = [], metrics = {};
const browser = await launch();
const FRUIT = 'item.crop.glimmerberry', FEED = 'item.feed';
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 76 });
const tap = (p, sel) => { const n = p.page.locator(`${WIN} ${sel}`); return p.tablet ? n.tap() : n.click(); };
const hint = (p) => p.page.evaluate((w) => { const n = document.querySelector(`${w} [data-glim-hint]:not([hidden])`); return n ? [n.dataset.text, n.dataset.note].filter(Boolean).join(' | ') : ''; }, WIN);
const hintIs = async (p, want) => { for (let i = 0; i < 80; i++) { if (want instanceof RegExp ? want.test(await hint(p)) : await hint(p) === want) return true; await sleep(50); } return false; };
const settled = (p) => until(p, (d) => !d.pending(), null, 15000);
const press = async (p) => { await dbg(p, (d) => d.act('use')); await settled(p); };
const clock = (A, B, day, hour, min = 0) => { const tick = tickAt(day, hour, min); return dbg(A, (d, tick) => d.setClock(tick), tick).then(() => until(B, (d, tick) => d.tick() >= tick, tick)); };
/** Jede Meldung des HUD, in ihrer Reihenfolge. */
const listen = (p) => p.page.evaluate((w) => {
  const n = document.querySelector(`${w} .glim-hud-status`);
  window.__said = [];
  new MutationObserver(() => window.__said.push(n.textContent)).observe(n, { childList: true, characterData: true, subtree: true });
}, WIN);
const said = (p, text) => p.page.evaluate((text) => window.__said.filter((x) => x === text).length, text);
const hears = async (p, text, ms = 6000) => { for (const end = Date.now() + ms; Date.now() < end;) { if (await said(p, text)) return true; await sleep(60); } return false; };
const card = async (p, day) => {
  const sel = `${WIN} [data-glim-summary][data-day="${day}"]`;
  await p.page.locator(sel).waitFor({ timeout: 20000 });
  return p.page.evaluate((sel) => [...document.querySelectorAll(`${sel} [data-part="notes"] p`)].map((n) => n.textContent), sel);
};
const dismiss = async (p) => { await tap(p, '[data-glim-summary] [data-act="close"]'); await p.page.locator(`${WIN} [data-glim-summary]`).waitFor({ state: 'detached' }); };
const hold = (p, item) => dbg(p, async (d, item) => { let i = d.bar().indexOf(item); if (i < 0) { const bar = d.bar(); bar[8] = item; d.request('inventory.bar', { bar }); i = 8; } d.slot(i); }, item).then(() => settled(p));

function put(s, blocks) {
  for (const [pos, blockId] of blocks) { s.blockEdits = s.blockEdits.filter((e) => e.pos.join() !== pos.join()); s.blockEdits.push({ pos, blockId }); }
  s.blockEdits.sort((x, y) => x.pos[0] - y.pos[0] || x.pos[1] - y.pos[1] || x.pos[2] - y.pos[2]);
}
const clockAt = (s, day, hour, min) => { s.clock.tick = tickAt(day, hour, min); for (const k of ['calendar', 'farmday', 'tradeday']) s.records[k] = { main: { day } }; };
/** Beide in Lindhain, dazu fertige Blöcke. */
function lindhain(day, hour, min, more) {
  const s = playedWorld('prolog', 'frei', { day, hour: 10 }), [a, b] = open(s).ids;
  clockAt(s, day, hour, min);
  Object.assign(s.actors[a], { pos: [-13.5, 20, -32.5] });
  Object.assign(s.actors[b], { pos: [-13.5, 20, -33.6] });
  more(s, a, b);
  return s;
}
async function part(name, build, fn, { hints = false } = {}) {
  if (only.length && !only.includes(name)) return;
  t.note(`--- ${name}`);
  const t0 = Date.now(), pair = [];
  try {
    const world = build();
    for (const [i, size] of [{ width: 1280, height: 800 }, { width: 1180, height: 820, hasTouch: true }].entries()) {
      const p = await openContext(browser, { ...size, tag: `${'AB'[i]}: `, hints });
      p.tablet = !!i;
      p.tag = 'AB'[i];
      p.page.setDefaultTimeout(12000);
      pair.push(p);
      await devApp(p.page);
      await stateIs(p, 'menu');
    }
    const [A, B] = pair;
    await A.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: 'k15.world', mimeType: 'application/json', buffer: Buffer.from(encodeWorld(world)) });
    await A.page.locator(`${WIN} .glim-world [data-act="open-world"]`).first().click();
    await answerFigure(A.page);
    await B.page.click(way('join'));
    if (!(await connect(A, B)).ok) throw new Error('keine gemeinsame Partie');
    await Promise.all([A, B].map(listen));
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

// ---------- H19 ----------
const TIRED = 'Ihr werdet müde. Um zwei Uhr schlaft ihr ein, und morgen fehlt euch Kraft.', EYES = 'Gleich fallen euch die Augen zu.', RIPE = 'Auf dem Beet ist noch etwas reif. Morgen ist es zu spät.';
const BEDS = [[-13, 19, -32], [-13, 19, -31], [-13, 19, -30]];
const late = (p) => p.page.evaluate((w) => document.querySelector(`${w} .glim-hud-clock`).dataset.late, WIN);
await part('abend', () => lindhain(13, 23, 50, (s, a) => {
  put(s, BEDS.map((pos) => [pos, 'block.soil_sown']));
  s.records.field = Object.fromEntries(BEDS.map((pos, i) => [pos.join(), { pos, tilled: 0, crop: { id: 'crop.carrot', sown: 0, by: a, days: i ? 1 : 4, ...(i ? {} : { ripe: true }) } }]));
}), async (A, B) => {
  const early = await Promise.all([A, B].map(late));
  await clock(A, B, 13, 0, 0);
  for (const p of [A, B]) t.check(`${p.tag} · Mitternacht: Meldung und gefärbte Uhr`, await hears(p, TIRED) && await late(p) === 'true' && early.every((x) => x === 'false'), J(early));
  await Promise.all([A, B].map((p) => shot(p, `abend-mitternacht-${p.tag}`)));
  await B.page.reload();
  if (!await stateIs(A, 'paused', 18000)) throw new Error('A wartet nicht auf B');
  await devApp(B.page);
  await stateIs(B, 'menu');
  await A.page.locator(panel('again')).click();
  await B.page.click(way('join'));
  if (!(await connect(A, B)).ok) throw new Error('B kommt nicht zurück');
  await listen(B);
  await loaded(B);
  await sleep(2500);
  t.check('nach dem Neuladen kommt sie nicht noch einmal', await said(B, TIRED) === 0 && await said(A, TIRED) === 1, J([await said(A, TIRED), await said(B, TIRED)]));
  await clock(A, B, 13, 1, 30);
  for (const p of [A, B]) t.check(`${p.tag} · halb zwei: „Gleich fallen euch die Augen zu.“`, await hears(p, EYES));
  await clock(A, B, 13, 1, 58);
  for (const p of [A, B]) {
    const notes = await card(p, 14), found = [findNote(14, await dbg(p, (d) => d.records()))].filter(Boolean);      // W8: alle vier Tage ein Fund
    t.check(`${p.tag} · Morgenkarte am Tag 14 nennt drei Pflanzen`, J(notes) === J(['Morgen beginnt der Sommer. Erntet heute, was reif ist: 3 Pflanzen verdorren über Nacht.', ...found]), J(notes));
    await shot(p, `abend-karte-${p.tag}`);
    await dismiss(p);
  }
  await clock(A, B, 14, 18, 0);
  for (const p of [A, B]) t.check(`${p.tag} · am Abend vor dem Sommer: Es ist noch etwas reif`, await hears(p, RIPE) && await late(p) === 'false');
  await clock(A, B, 14, 1, 58);
  for (const p of [A, B]) {
    const notes = await card(p, 15);
    const dead = await dbg(p, (d) => Object.values(d.records().field).filter((f) => f.crop?.dead).length);
    t.check(`${p.tag} · am Morgen sind genau die drei verdorrt, die Karte schweigt`, dead === 3 && !notes.length, J([dead, notes]));
    await dismiss(p);
  }
});
await part('bett', () => lindhain(5, 23, 50, (s, a, b) => { s.records.rest = { [b]: { bed: [6, 20, -9], tick: s.clock.tick } }; }), async (A, B) => {
  await clock(A, B, 5, 0, 0);
  t.check('A steht und liest sie', await hears(A, TIRED));
  await sleep(1500);
  t.check('B liegt und liest nichts', await said(B, TIRED) === 0);
});

// ---------- H16 ----------
let plants = [];
const SHOP = '[data-view="village"]:not([hidden])';
await part('wesen', () => {
  const s = playedWorld('finale', 'abspann', { day: 22, hour: 10 }), w = open(s), [a, b] = w.ids;
  const at = w.village.personAt('fabius', tickAt(22, 9), s.records).pos.map(Math.floor);
  const near = travelCells((p) => w.world.getBlock(...p), w.blocks, at, 2);
  const taken = new Set([at, ...near].map((c) => `${c[0]},${c[2]}`)), solid = (p) => w.blocks.list[w.blocks.index[w.world.getBlock(...p)]].solid;
  const mid = near[0].map((v, i) => (v + near[1][i]) / 2);
  const cells = [];
  for (let x = at[0] - 4; x <= at[0] + 4; x++) for (let z = at[2] - 4; z <= at[2] + 4; z++) {
    const c = [x, near[0][1] - 1, z], far = Math.hypot(x - mid[0], z - mid[2]);
    if (far > 1.2 && far < 3 && !taken.has(`${x},${z}`) && solid(c) && [1, 2].every((h) => w.world.getBlock(x, c[1] + h, z) === 'block.air')) cells.push([far, c]);
  }
  plants = cells.sort((x, y) => x[0] - y[0]).slice(0, 3).map(([, c]) => c);
  if (plants.length < 3) throw new Error('kein Platz für drei Pflanzen');
  put(s, plants.map((pos) => [pos, 'block.soil_sown']));
  clockAt(s, 21, 1, 55);
  s.records.field = Object.fromEntries(plants.map((pos) => [pos.join(), { pos, tilled: 0, wet: 21, crop: { id: 'crop.glimmerberry', sown: 0, by: a, days: 5 } }]));
  s.records.purse.main.coins = 5000;
  s.records.pet = {};
  [a, b].forEach((id, i) => { Object.assign(s.actors[id], { pos: [near[i][0] + 0.5, near[i][1], near[i][2] + 0.5] }); delete s.records.inventory[id].items[FRUIT]; });
  return s;
}, async (A, B) => {
  const NOTE = 'Eure Glimmerbeeren sind reif. Heute Nacht könnte jemand vorbeikommen, der sie mag.';
  const look = (p, pos) => aim(p, [pos[0], pos[1] + 0.12, pos[2]]);
  for (const p of [A, B]) {
    const notes = await card(p, 22);
    t.check(`${p.tag} · die Morgenkarte kündigt den Besuch an`, notes.includes(NOTE), J(notes));
    await shot(p, `wesen-karte-${p.tag}`);
    await dismiss(p);
  }
  await clock(A, B, 22, 9, 0);
  for (const p of [B, A]) {
    const pos = await until(p, (d) => { const x = d.people().find((q) => q.id === 'fabius'); return x?.activity === 'work' ? x.pos : null; }, null, 60000);
    await face(p, [pos[0], pos[1] + 1.05, pos[2]]);
    if (!await until(p, (d) => d.use()?.personId === 'fabius')) throw new Error(`Fabius nicht im Fadenkreuz: ${J(await dbg(p, (d) => [d.use(), d.me()]))}`);
    await dbg(p, (d) => d.act('use'));
    await tap(p, `${SHOP} [data-key="buy"]`);
    await tap(p, `${SHOP} [data-key="shop.buy:item.seed.glimmerberry"]`);
    const text = await p.page.locator(`${WIN} ${SHOP} .glim-village-pick`).innerText();
    t.check(`${p.tag} · Fabius sagt es beim Kauf`, text.includes('„Lasst eine stehen und kommt nachts wieder. Aber leise.“'), text);
    await shot(p, `wesen-laden-${p.tag}`);
    await p.page.keyboard.press('Escape');
    await p.page.locator(`${WIN} ${SHOP}`).waitFor({ state: 'hidden' });
  }
  // Ab 19 Uhr sind Fabius und die Nachbarn fort und stehen nicht mehr vor den Pflanzen
  await clock(A, B, 22, 19, 30);
  // Vor der Nacht: Jede erntet eine Pflanze und hat damit ihre Beere, die dritte bleibt stehen
  for (const [i, p] of [A, B].entries()) {
    await hold(p, 'block.plank');
    await look(p, plants[i]);
    t.check(`${p.tag} · vor 21 Uhr: Ernten mit zweiter Zeile`, await hintIs(p, 'Ernten · Glimmerbeere | ab 21 Uhr kommt Besuch'), await hint(p));
    if (i) {
      for (const [name, size] of Object.entries({ quer: { width: 1180, height: 820 }, hoch: { width: 820, height: 1180 }, handy: { width: 390, height: 844 } })) {
        await p.page.setViewportSize(size);
        await sleep(700);
        await shot(p, `wesen-hinweis-${name}`);
        await dbg(p, (d) => d.hud.showSummary({ day: 14, weather: 'sun', earned: 84, sold: [{ itemId: 'item.egg', n: 3 }], energy: { value: 60, max: 100 }, note: 'awake',
          notes: ['Morgen beginnt der Sommer. Erntet heute, was reif ist: 8 Pflanzen verdorren über Nacht.', '2 Tiere fanden nichts im Trog.', 'Eure Glimmerbeeren sind reif. Heute Nacht könnte jemand vorbeikommen, der sie mag.'] }));
        await sleep(600);
        const box = await p.page.evaluate((w) => { const c = document.querySelector(`${w} .glim-sum-card`), r = c.getBoundingClientRect(), g = document.querySelector(`${w} .glim-play`).getBoundingClientRect();
          return { in: r.left >= g.left && r.right <= g.right && r.top >= g.top && r.bottom <= g.bottom, scrollt: c.scrollHeight - c.clientHeight, breit: c.scrollWidth - c.clientWidth }; }, WIN);
        t.check(`Morgenkarte mit drei Sätzen · ${name}`, box.in && box.scrollt <= 0 && box.breit <= 0, J(box));
        await shot(p, `karte-${name}`);
        await dbg(p, (d) => d.hud.closeSummary());
      }
      await p.page.setViewportSize({ width: 1180, height: 820 });
      await sleep(500);
    }
    await press(p);
    t.check(`${p.tag} · hat ihre Beere`, await until(p, (d, id) => d.items()[id] >= 1, FRUIT) === true);
    await hold(p, FRUIT);
    await look(p, plants[2]);
    t.check(`${p.tag} · vor 21 Uhr mit der Beere: „Erst in der Nacht“`, await hintIs(p, /^Erst in der Nacht – ab 21 Uhr/), await hint(p));
    await shot(p, `wesen-tag-beere-${p.tag}`);
    await press(p);
    t.check(`${p.tag} · und die Pflanze bleibt stehen`, await dbg(p, (d, k) => d.records().field[k].crop.ripe, plants[2].join()) === true);
  }
  await clock(A, B, 22, 21, 5);
  for (const p of [A, B]) {
    await hold(p, 'block.plank');
    await look(p, plants[2]);
    t.check(`${p.tag} · nachts ohne Beere in der Hand`, await hintIs(p, /Nimm eine Glimmerbeere in die Hand\.$/), await hint(p));
    await shot(p, `wesen-nacht-${p.tag}`);
    await hold(p, FRUIT);
    t.check(`${p.tag} · nachts mit Beere: Anbieten`, await hintIs(p, 'Anbieten · Glimmerbeere für Funkelfuchs'), await hint(p));
    await press(p);
    const me = await dbg(p, (d) => d.actorId);
    for (const q of [A, B]) t.check(`${p.tag} hat ihren Fuchs, ${q.tag} sieht ihn`, await until(q, (d, me) => d.records().pet[me]?.kind === 'pet.fox', me) === true);
  }
  await hold(B, 'block.plank');
  t.check('danach steht an der Pflanze wieder nur „Ernten“', await hintIs(B, 'Ernten · Glimmerbeere') || /Streicheln/.test(await hint(B)), await hint(B));
  await shot(A, 'wesen-fuechse');
});

// ---------- H18 ----------
const TROUGHS = [[-13, 20, -30], [-15, 20, -33]];
await part('trog', () => lindhain(3, 9, 0, (s, a, b) => {
  put(s, TROUGHS.map((pos) => [pos, 'block.trough']));
  s.records.inventory[a].items[FEED] = 40;
  s.records.inventory[b].items[FEED] = 10;
  const animal = (id, kind, home) => [id, { id, kind, home, born: 1, since: 0, mood: 3 }];
  s.records.animal = Object.fromEntries([animal('k15-1', 'animal.cow', TROUGHS[0]), animal('k15-2', 'animal.goat', [-40, 20, -30])]);
}), async (A, B) => {
  const [T1, T2] = TROUGHS;
  for (const p of [A, B]) await hold(p, FEED);
  await Promise.all([aim(A, T1), aim(B, T1)]);
  t.check('leerer Trog: „Futter 0 von 20“', await hintIs(A, 'Füttern · Futter 0 von 20') && await hintIs(B, 'Füttern · Futter 0 von 20'), J([await hint(A), await hint(B)]));
  await shot(A, 'trog-leer');
  await press(B);
  t.check('B füllt fünf ein, fünf bleiben', await hears(B, '5 Futter eingefüllt, 5 übrig.') && await said(A, '5 Futter eingefüllt, 5 übrig.') === 0);
  t.check('A sieht den neuen Stand', await hintIs(A, 'Füttern · Futter 5 von 20 · reicht 2 Tage'), await hint(A));
  await sleep(300);
  await shot(A, 'trog-duenn');
  await aim(B, T2);
  await hintIs(B, 'Füttern · Futter 0 von 20');
  await press(B);
  t.check('der zweite Trog bekommt den Rest', await hears(B, '5 Futter eingefüllt, keins übrig.') && await until(A, (d, [x, y]) => d.records().trough[x]?.feed === 5 && d.records().trough[y]?.feed === 5, [T1.join(), T2.join()]) === true);
  t.check('ohne Futter in der Tasche steht das da', await hintIs(B, 'Futter 5 von 20 · du hast keins dabei'), await hint(B));
  await shot(B, 'trog-keins-dabei');
  await press(A); await sleep(300);
  await shot(A, 'trog-halb');
  for (let i = 0; i < 2; i++) { await press(A); await sleep(150); }
  t.check('nach viermal ist er voll und die Taste tut nichts', await hintIs(A, 'Futter 20 von 20') && await dbg(A, (d) => d.use()?.none) === true && await dbg(A, (d, id) => d.items()[id], FEED) === 25, await hint(A));
  await sleep(300);
  await shot(A, 'trog-voll');
  await aim(B, T1); await sleep(400);
  await shot(B, 'trog-voll-B');
  await clock(A, B, 3, 1, 58);
  for (const p of [A, B]) {
    const notes = await card(p, 4);
    t.check(`${p.tag} · am Morgen steht das hungrige Tier auf der Karte`, J(notes) === J(['Die Ziege fand nichts im Trog.']), J(notes));
    await dismiss(p);
  }
  // Abgebauter Trog: Das Stroh bleibt nicht in der Luft
  await dbg(A, (d, pos) => d.request('block.remove', { pos }), T2);
  await settled(A);
  for (const p of [A, B]) t.check(`${p.tag} · ohne Trog kein Stroh`, await until(p, (d) => d.scene().props.filter((x) => x.kind === 'feed').length === 1) === true);
});

// ---------- H20 ----------
/** Ein Schaf, das ab halb sieben lange still steht, davor A. Neben A sitzt ihr Fuchs, davor B. Hinter Schaf und Fuchs liegt je ein leeres Beet. */
const CARROT = 'item.seed.carrot', CAN = 'item.tool.can.wood';
let front = null;
await part('vorrang', () => {
  const from = tickAt(3, 6, 30), HOME = [-15, 20, -33], w = open(playedWorld('prolog', 'frei', { day: 3, hour: 6 }));
  const kind = (...pos) => w.world.getBlock(...pos), solid = (...pos) => w.blocks.list[w.blocks.index[kind(...pos)]].solid;
  const free = (c) => solid(Math.floor(c[0]), 19, Math.floor(c[2])) && [20, 21].every((y) => kind(Math.floor(c[0]), y, Math.floor(c[2])) === 'block.air');
  const people = [0, 400, 800, 1200].flatMap((t) => w.village.peopleAt(from + t).map((q) => q.pos).filter(Boolean));
  for (let i = 0; i < 200000 && !front; i++) {
    const sheep = { id: `k15-s${i}`, kind: 'animal.sheep', home: HOME, born: 1, since: 0, mood: 3 };
    const at = (t) => animalPose(sheep, from + t).pos, S = at(200);
    // Fast 40 Sekunden am selben Fleck, und die Leute sind noch in ihren Häusern
    if (people.some((q) => Math.hypot(q[0] - S[0], q[2] - S[2]) < 3)) continue;
    if ([0, 250, 500, 750].some((t) => Math.hypot(at(t)[0] - S[0], at(t)[2] - S[2]) > 0.05)) continue;
    const a = [S[0], 20, S[2] + 1.8], F = petPose({ pos: a, yaw: 0 }, from, 'pet.fox').pos, b = [F[0], 20, F[2] + 1.8];
    const beds = [S, F].map((c) => [Math.floor(c[0]), 19, Math.floor(c[2] - 0.55)]);
    if ([S, a, F, b, ...beds.map(([x, , z]) => [x + 0.5, 20, z + 0.5])].every(free)) front = { sheep, a, b, beds };
  }
  if (!front) throw new Error('kein Schaf, das still steht');
  return lindhain(3, 6, 30, (s, a, b) => {
    put(s, front.beds.map((pos) => [pos, 'block.soil']));
    s.records.field = Object.fromEntries(front.beds.map((pos) => [pos.join(), { pos, tilled: 0 }]));
    s.records.animal = { [front.sheep.id]: front.sheep };
    s.records.pet = { [a]: { kind: 'pet.fox', mood: 3, since: 1 } };
    s.records.can = Object.fromEntries([a, b].map((id) => [id, { water: 5 }]));
    for (const [id, pos] of [[a, front.a], [b, front.b]]) {
      Object.assign(s.actors[id], { pos });
      Object.assign(s.records.inventory[id].items, { [CARROT]: 2, [CAN]: 1 });
    }
  });
}, async (A, B) => {
  const field = (p, k) => dbg(p, (d, k) => d.records().field[k], k);
  const petted = (p) => dbg(p, (d) => [Object.values(d.records().animal)[0].petted, Object.values(d.records().pet)[0].petted].map((x) => x === 3));
  await aim(A, front.beds[0]);
  for (const [i, p, who] of [[0, A, 'Schaf'], [1, B, 'Funkelfuchs']]) {
    const bed = front.beds[i], k = bed.join();
    await aim(p, bed);
    await hold(p, 'block.plank');
    t.check(`${p.tag} · ${who} steht vor dem Beet`, await hintIs(p, `Streicheln · ${who}`), await hint(p));
    await hold(p, CARROT);
    t.check(`${p.tag} · mit Saat: Säen, am ${who} vorbei`, await hintIs(p, /^Säen · /), await hint(p));
    await shot(p, `vorrang-saat-${p.tag}`);
    await press(p);
    t.check(`${p.tag} · die Saat liegt im Beet`, (await field(p, k)).crop?.id === 'crop.carrot' && !(await petted(p))[i], J(await field(p, k)));
    await hold(p, CAN);
    t.check(`${p.tag} · mit Kanne: Gießen`, await hintIs(p, /^Gießen/), await hint(p));
    await press(p);
    t.check(`${p.tag} · das Beet ist nass, gestreichelt ist niemand`, (await field(p, k)).wet === 3 && !(await petted(p))[i], J([await field(p, k), await petted(p)]));
    await hold(p, 'block.plank');
    t.check(`${p.tag} · ohne Gerät: Streicheln`, await hintIs(p, `Streicheln · ${who}`), await hint(p));
    await shot(p, `vorrang-streicheln-${p.tag}`);
    await press(p);
    t.check(`${p.tag} · ${who} ist gestreichelt`, (await petted(p))[i], J(await petted(p)));
  }
});

// ---------- H17 ----------
const settledOff = async (p) => { for (let i = 0; i < 40; i++) { if (!await plain(p, INVITE) && !await plain(p, '.glim-hud-wait')) return true; await sleep(50); } return false; };
const SIZES = { quer: { width: 1180, height: 820 }, hoch: { width: 820, height: 1180 }, handy: { width: 390, height: 844 } };
const plain = (p, sel) => p.page.evaluate(([w, s]) => { const e = document.querySelector(`${w} ${s}`); return e?.getClientRects().length ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, [WIN, sel]);
const inside = (p, sel) => p.page.evaluate(([w, s]) => { const r = document.querySelector(`${w} ${s}`)?.getBoundingClientRect(), g = document.querySelector(`${w} .glim-play`).getBoundingClientRect();
  return !!r?.width && r.left >= g.left - 1 && r.right <= g.right + 1 && r.top >= g.top - 1 && r.bottom <= g.bottom + 1; }, [WIN, sel]);
const shows = async (p, sel, text, ms = 5000) => { for (const end = Date.now() + ms; Date.now() < end;) { if ((await plain(p, sel)).includes(text)) return true; await sleep(60); } return false; };
const REST = '[data-glim-rest] .glim-rest-card', INVITE = '[data-glim-invite]';
await part('mittag', () => lindhain(12, 11, 0, (s) => {
  put(s, TROUGHS.map((pos) => [pos, 'block.bed']));
  for (const id of open(s).ids) s.records.energy = { ...s.records.energy, [id]: { value: 40, max: 100 } };
}), async (A, B) => {
  const [ada, bo] = [A, B], [BED_A, BED_B] = TROUGHS;
  await aim(ada, BED_A); await aim(bo, BED_B);
  await hintIs(ada, /^Bis morgen/);
  t.check('A · vor 12 Uhr abgelehnt: „Ausruhen geht ab 12 Uhr.“', (await press(ada), await hears(ada, 'Ausruhen geht ab 12 Uhr.')));
  await clock(A, B, 12, 12, 0);
  for (const p of [A, B]) t.check(`${p.tag} · am Bett: ausruhen, und das Fest steht dabei`, await hintIs(p, 'Bis morgen ausruhen · heute ist noch Blütenfest'), await hint(p));
  await shot(A, 'mittag-hinweis-A');
  for (const [name, size] of Object.entries(SIZES)) { await B.page.setViewportSize(size); await sleep(600); await shot(B, `mittag-hinweis-${name}`); t.check(`Hinweis am Bett passt ins Bild · ${name}`, await inside(B, '[data-glim-hint]')); }
  await B.page.setViewportSize(SIZES.quer);
  await press(ada);
  t.check('B liest: „Ada möchte bis morgen ausruhen.“', await shows(B, INVITE, 'Ada möchte bis morgen ausruhen.'), await plain(B, INVITE));
  t.check('B · daneben steht nicht noch einmal, dass sie liegt', !await plain(B, '.glim-hud-wait'));
  await shot(B, 'mittag-meldung-B');
  t.check('A liest, worauf sie wartet', await shows(A, REST, 'Es geht weiter, sobald Bo auch liegt. Bewegen steht wieder auf.'), await plain(A, REST));
  await shot(A, 'mittag-karte-A');
  t.check('B · nach zwölf Sekunden geht die Meldung, dann steht die Zeile bei der Uhr', await shows(B, '.glim-hud-wait', 'Die andere liegt schon im Bett', 16000) && !await plain(B, INVITE));
  await shot(B, 'mittag-zeile-B');
  t.check('eine allein beendet den Tag nicht', await dbg(A, (d) => d.records().calendar.main.day) === 12);
  await A.page.keyboard.down('KeyW'); await sleep(200); await A.page.keyboard.up('KeyW');
  t.check('Bewegen steht wieder auf, Meldung und Zeile sind fort', await until(B, (d) => !Object.keys(d.records().rest).length) === true && await settledOff(B));
  // Jetzt liegt B, in drei Formaten
  await aim(bo, BED_B); await hintIs(bo, /^Bis morgen/);
  await press(bo);
  t.check('A liest: „Bo möchte bis morgen ausruhen.“', await shows(A, INVITE, 'Bo möchte bis morgen ausruhen.'));
  for (const [name, size] of Object.entries(SIZES)) {
    await B.page.setViewportSize(size); await sleep(600); await shot(B, `mittag-karte-${name}`);
    t.check(`Karte im Liegen passt ins Bild · ${name}`, await inside(B, REST) && await shows(B, REST, 'Es geht weiter, sobald Ada auch liegt.'));
  }
  await B.page.setViewportSize(SIZES.quer);
  await aim(ada, BED_A); await hintIs(ada, /^Bis morgen/);
  await press(ada);
  for (const p of [A, B]) {
    await card(p, 13);
    t.check(`${p.tag} · 6 Uhr am nächsten Morgen mit 100`, await until(p, (d) => d.records().calendar.main.day === 13 && d.records().energy[d.actorId].value === 100) === true);
    await dismiss(p);
  }
});

// ---------- H22 ----------
const PIE = 'item.food.leek_pie', TASTY = 'Zusammen schmeckt es besser: +5 Energie für euch beide.';
await part('tisch', () => lindhain(5, 10, 0, (s, a, b) => {
  put(s, [[TROUGHS[0], 'block.table']]);
  Object.assign(s.actors[b], { pos: [-15.5, 20, -30.5] });
  for (const id of [a, b]) s.records.inventory[id].items[PIE] = 4;
  s.records.energy = { [a]: { value: 100, max: 100 }, [b]: { value: 100, max: 100 } };
}), async (A, B) => {
  const pies = (p) => dbg(p, (d, id) => d.items()[id] ?? 0, PIE), bells = (p) => dbg(p, (d) => d.audio().sounds.played['story.agree'] || 0);
  for (const p of [A, B]) { await hold(p, PIE); await aim(p, TROUGHS[0]); }
  for (const p of [A, B]) t.check(`${p.tag} · am Tisch verrät der Hinweis das Mitessen`, await hintIs(p, 'Essen · Lauchkuchen · zu zweit gibt es mehr'), await hint(p));
  await shot(A, 'tisch-hinweis-A');
  for (const [name, size] of Object.entries(SIZES)) { await B.page.setViewportSize(size); await sleep(600); await shot(B, `tisch-hinweis-${name}`); t.check(`Hinweis am Tisch passt ins Bild · ${name}`, await inside(B, '[data-glim-hint]'));
    await dbg(B, (d, text) => d.hud.setStatus(text), TASTY); await sleep(500); await shot(B, `tisch-meldung-${name}`);
    t.check(`eine Meldung liegt nicht auf dem Hinweis · ${name}`, await B.page.evaluate((w) => { const [a, b] = ['[data-glim-hint]', '.glim-hud-status'].map((s) => document.querySelector(`${w} ${s}`).getBoundingClientRect());
      return b.height > 0 && (b.bottom <= a.top || b.top >= a.bottom || b.right <= a.left || b.left >= a.right); }, WIN)); }
  await B.page.evaluate(() => { window.__said = []; });
  await B.page.setViewportSize(SIZES.quer);
  await sleep(400);
  await press(A);
  t.check('A isst satt, weil B am Tisch steht', await pies(A) === 3);
  t.check('B liest: „Ada isst gerade. Iss mit!“', await shows(B, INVITE, 'Ada isst gerade. Iss mit!'), await plain(B, INVITE));
  await shot(B, 'tisch-einladung-B');
  const before = await Promise.all([A, B].map(bells));
  await hintIs(B, /^Essen/);
  await press(B);
  const [pa, pb] = await Promise.all([A, B].map((p) => dbg(p, (d) => d.me().pos)));
  await Promise.all([face(A, [pb[0], pb[1] + 1.8, pb[2]]), face(B, [pa[0], pa[1] + 1.8, pa[2]])]);
  await sleep(500);
  await Promise.all([A, B].map((p) => shot(p, `tisch-herz-${p.tag}`)));
  for (const [i, p] of [A, B].entries()) {
    t.check(`${p.tag} · liest „Zusammen schmeckt es besser“ und hört es`, await hears(p, TASTY) && await bells(p) > before[i]);
    t.check(`${p.tag} · wird nicht noch einmal zum Essen gebeten`, !await plain(p, INVITE), await plain(p, INVITE));
  }
  for (const p of [A, B]) { await aim(p, TROUGHS[0]); t.check(`${p.tag} · danach sagt der Hinweis nur noch „Essen“`, await hintIs(p, 'Essen · Lauchkuchen'), await hint(p)); }
  // Allein und satt bleibt es bei der Ablehnung
  const count = await pies(A);
  await clock(A, B, 5, 11, 0);                                          // länger als 30 Sekunden her
  await dbg(B, (d) => d.look(Math.PI / 2, 0));
  await B.page.keyboard.down('KeyW'); await sleep(2200); await B.page.keyboard.up('KeyW');
  const far = await dbg(B, (d) => d.me().pos);
  await aim(A, TROUGHS[0]); await hintIs(A, /^Essen/);
  if (Math.hypot(far[0] + 12.5, far[2] + 29.5) > 4.5) { await press(A); t.check('A · allein und satt: kein Gericht verschwendet', await pies(A) === count, J(far)); await shot(A, 'tisch-satt-allein'); }
  else t.check('B ist weit genug weg', false, J(far));
});

// ---------- Tablet hochkant: Der Hinweis am Fadenkreuz liegt auf keiner Fläche ----------
const TABLETS = { hoch: { width: 820, height: 1180 }, schmal: { width: 768, height: 1024 } };
const HINTS = {
  bett: { text: 'Bis morgen ausruhen · ab 18 Uhr geht eure Geschichte weiter', control: 'use' },
  tisch: { text: 'Essen · Lauchkuchen · zu zweit gibt es mehr', control: 'use' },
  trog: { text: 'Füttern · Futter 5 von 20 · reicht nicht für alle', control: 'use' },
  beere: { text: 'Ernten · Glimmerbeere', note: 'Nimm eine Glimmerbeere in die Hand.', control: 'use' },
  voll: { text: 'Hier ist kein Platz mehr frei. Je Trog leben vier Tiere.', control: null },
  kurz: { text: 'Einsetzen · Kuh · noch 4 Plätze frei', control: 'use' },
};
/** Kasten eines Elements, dazu alles, was er berührt: Flächen, Anzeigen, Fadenkreuz, Leiste, Rand. */
const laid = (p, sel) => p.page.evaluate(([w, s]) => {
  const el = document.querySelector(`${w} ${s}`), a = el?.getBoundingClientRect(), g = document.querySelector(`${w} .glim-play`).getBoundingClientRect();
  if (!a?.width) return { box: null, hits: ['nicht zu sehen'] };
  const hits = a.left < g.left || a.right > g.right || a.top < g.top || a.bottom > g.bottom ? ['Rand'] : [];
  for (const x of document.querySelectorAll(`${w} :is(.glim-touch button, .glim-hud-cross, .glim-hud-pill, .glim-hud-journal, .glim-hud-step, .glim-hud-form, .glim-hud-slot, .glim-hud-status.is-on, .glim-hud-invite, .glim-hud-teach)`)) {
    const b = x.getBoundingClientRect();
    if (x !== el && b.width && !x.contains(el) && !(b.left >= a.right || b.right <= a.left || b.top >= a.bottom || b.bottom <= a.top)) hits.push(x.dataset.act || x.className);
  }
  return { box: [a.left - g.left, a.top - g.top, a.right - g.left, a.bottom - g.top].map(Math.round), hits };
}, [WIN, sel]);
await part('tablet', () => lindhain(12, 13, 0, (s) => {
  put(s, [[TROUGHS[1], 'block.bed']]);
  s.records.ability = Object.fromEntries(['thread', 'freiform'].map((id) => [id, { from: 'prolog' }]));
}), async (A, B) => {
  const long = 'Morgen beginnt der Sommer. Erntet heute, was reif ist: 8 Pflanzen verdorren über Nacht.';
  await aim(B, TROUGHS[1]);
  t.check('B · am Bett steht der Hinweis', await hintIs(B, 'Bis morgen ausruhen · heute ist noch Blütenfest'), await hint(B));
  const real = async (name) => { const at = await laid(B, '[data-glim-hint]'); (metrics.tablet ??= {})[name] = at; t.check(`Tablet · ${name}: Der Hinweis liegt auf keiner Fläche und keiner Anzeige`, !at.hits.length, J(at)); };
  for (const [name, size] of Object.entries(TABLETS)) {
    await B.page.setViewportSize(size); await sleep(700);
    await real(`${name} · echtes Bett`);
    await shot(B, `tablet-${name}-bett`);
    await dbg(B, (d) => d.hud.setStep({ chapterId: 'daemmermoor', chapterName: 'Dämmermoor', id: 'gabe', index: 4, count: 5, title: 'Lichtsaat für das Moor', text: 'Stellt euch beide an den Leuchtpunkt und nehmt die Gabe an. Danach wächst im Moor wieder Licht, und der Weg nach Hause bleibt hell.', role: null, control: 'use', ready: 'other', partner: 'Ada' }));
    for (const gift of [false, true]) {
      if (gift) {
        await chooseGift(B, 'freiform'); await sleep(300);
        t.check(`Tablet · ${name}: Die Zeile der Gabe steht da`, !!(await laid(B, '[data-glim-gift]')).box);
      }
      for (const [k, h] of Object.entries(HINTS)) for (const say of [false, true]) {
        await dbg(B, (d, [h, s]) => { d.hud.setHint(h); d.hud.setStatus(s, null, 4000); }, [h, say ? long : '']); await sleep(250);
        await real(`${name} · ${k}${say ? ' · mit Meldung' : ''}${gift ? ' · mit Gabe' : ''}`);
        t.check(`Tablet · ${name} · ${k}: Der ganze Satz steht da`, await hint(B) === [h.text, h.note].filter(Boolean).join(' | '), await hint(B));
        if (say) await shot(B, `tablet-${name}-${k}${gift ? '-gabe' : ''}`);
      }
    }
    metrics.tablet[`${name} · Flächen`] = await B.page.evaluate((w) => { const g = document.querySelector(`${w} .glim-play`).getBoundingClientRect(); return [[g.width, g.height], ...[...document.querySelectorAll(`${w} :is(.glim-touch button, .glim-hud-cross, .glim-hud-step, .glim-hud-form)`)].map((b) => { const r = b.getBoundingClientRect(); return [b.dataset.act || b.className, ...[r.left - g.left, r.top - g.top, r.right - g.left, r.bottom - g.top].map(Math.round)]; })]; }, WIN);
    await dbg(B, (d) => d.hud.setHint(null));
    await tap(B, '[data-glim-gift] [data-act="drop"]');
    await B.page.setViewportSize({ width: 1180, height: 820 }); await sleep(500);
    await dbg(B, (d) => d.look(0, 0)); await sleep(200);
    await aim(B, TROUGHS[1]); await hintIs(B, /^Bis morgen/);
    const quer = await laid(B, '[data-glim-hint]'), cross = await laid(B, '.glim-hud-cross');
    t.check(`Tablet · quer, danach wieder unter dem Fadenkreuz`, !quer.hits.length && quer.box[1] >= cross.box[3], J([quer, cross.box]));
  }
});

// ---------- H19 und G7: Kapitelkarte und Morgenkarte am selben Morgen ----------
const CHAPTER = '[data-view="chapter"]', MORNING = '[data-glim-summary]';
// Das Kapitel endet mit dem Gespräch zu Hause (Korrekturen G4). Jorin steht abends um acht und morgens um sechs an derselben Stelle vor seiner Tür
const ending = () => {
  const last = STORY_CHAPTERS.altwald.steps.find((x) => x.next === 'heimkehr').id;
  const s = playedWorld('altwald', last, { day: 12, hour: 20 }), w = open(s);
  const [evening, morning] = [tickAt(12, 20), tickAt(13, 6)].map((tick) => w.village.personAt('jorin', tick, s.records).pos);
  if (J(evening) !== J(morning)) throw new Error(`Jorin steht morgens woanders: ${J([evening, morning])}`);
  travelCells((p) => w.world.getBlock(...p), w.blocks, evening.map(Math.floor), 4).slice(2).forEach((c, i) => { s.actors[w.ids[i]].pos = [c[0] + 0.5, c[1], c[2] + 0.5]; });
  return s;
};
const seenCard = (p, sel) => p.page.evaluate(([w, s]) => !!document.querySelector(`${w} ${s}`)?.getClientRects().length, [WIN, sel]);
const comes = async (p, sel, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end;) { if (await seenCard(p, sel)) return true; await sleep(60); } return false; };
const editorOff = async (p) => { for (let i = 0; i < 12; i++) { await p.page.evaluate((w) => document.querySelector(`${w} .glim-av [data-act="cancel"]`)?.click(), WIN); await sleep(150); } };
const told = (p) => until(p, (d) => d.records().story.altwald?.step === 'frei', null, 15000);
await part('karten-a', ending, async (A, B) => {
  for (const p of [A, B]) await editorOff(p);
  t.check('vor dem Gespräch steht keine Kapitelkarte', !await seenCard(A, CHAPTER) && !await seenCard(B, CHAPTER));
  await say(A, 'jorin');
  for (const p of [A, B]) t.check(`${p.tag} · die Kapitelkarte steht`, await comes(p, CHAPTER), J(await dbg(p, (d) => [d.lastResult(), d.step()?.id])));
  await clock(A, B, 12, 1, 58);
  await until(B, (d) => d.records().ledger.main?.day === 13, null, 15000);
  await sleep(800);
  for (const p of [A, B]) {
    t.check(`${p.tag} · am Morgen wartet die Morgenkarte hinter ihr`, await seenCard(p, CHAPTER) && !await seenCard(p, MORNING));
    await tap(p, `${CHAPTER} [data-act="close"]`);
    const notes = await card(p, 13);
    t.check(`${p.tag} · danach kommt die Morgenkarte mit ihrem Satz`, notes[0]?.startsWith('Übermorgen beginnt der Sommer.'), J(notes));
    await dismiss(p);
  }
}, { hints: true });
await part('karten-b', ending, async (A, B) => {
  for (const p of [A, B]) await editorOff(p);
  await clock(A, B, 12, 1, 58);
  for (const p of [A, B]) await card(p, 13);
  // Die Morgenkarte liegt auf beiden Geräten noch offen: Das Gespräch geht deshalb als Anfrage hinaus, nicht über das Dorffenster
  await dbg(A, (d) => d.request('village.talk', { personId: 'jorin' }));
  await settled(A);
  for (const p of [A, B]) t.check(`${p.tag} · das Gespräch mit Jorin beendet das Kapitel`, !!await told(p), J(await dbg(p, (d) => [d.lastResult(), d.step()?.id])));
  await sleep(600);
  for (const p of [A, B]) {
    t.check(`${p.tag} · die Kapitelkarte wartet hinter der Morgenkarte`, await seenCard(p, MORNING) && !await seenCard(p, CHAPTER));
    await dismiss(p);
    t.check(`${p.tag} · danach kommt die Kapitelkarte`, await comes(p, CHAPTER));
  }
}, { hints: true });

// ---------- G1 · Vorrang neben der Marke ----------
/** Landeplatz im Prolog: Kiste oder Leuchtpunkt, der Hinweis nennt immer, was die Taste dann tut. A mit Q, B mit der Fläche. */
let crate = null;
await part('kiste', () => {
  const s = playedWorld(null, null), w = open(s), [x, y, z] = storyView(STORY_CHAPTERS, s, w.ids[0], { anchor: w.anchor }).mark;
  const find = (id) => { for (let i = -3; i <= 3; i++) for (let k = -3; k <= 3; k++) if (w.world.getBlock(x + i, y, z + k) === id) return [x + i, y, z + k]; return null; };
  crate = find('block.crate');
  if (!crate) throw new Error('keine Kiste am Landeplatz');
  // Beide stehen im Kasten der Marke: Von dort traf der Leuchtpunkt früher jeden Blick
  w.ids.forEach((id, i) => Object.assign(s.actors[id], { pos: [x + 0.2 + i * 0.6, y, z + 0.5] }));
  return s;
}, async (A, B) => {
  const use = (p) => (p.tablet ? p.page.locator(`${WIN} .glim-touch-btn[data-act="use"]`).tap() : p.page.keyboard.press('KeyQ'));
  const step = await dbg(A, (d) => d.step().id);
  for (const p of [A, B]) {
    await aim(p, crate);
    t.check(`${p.tag} · Blick auf die Kiste: Der Hinweis nennt die Kiste`, await hintIs(p, 'Kiste öffnen') && (await dbg(p, (d) => d.use())).panel === 'crate', await hint(p));
    await shot(p, `kiste-hinweis-${p.tag}`);
    await use(p);
    t.check(`${p.tag} · und die Taste öffnet sie, zugestimmt ist nichts`, await until(p, (d) => d.panel()?.kind === 'crate') === true && await dbg(p, (d) => d.step().id) === step);
    await p.page.keyboard.press('Escape');
    await until(p, (d) => !d.panel());
    const mark = await dbg(p, (d) => d.step().mark);
    await face(p, [mark[0] + 0.5, mark[1] - 0.1, mark[2] + 0.5]);
    t.check(`${p.tag} · Blick auf den Leuchtpunkt: Umsehen`, await hintIs(p, 'Umsehen · Landeplatz'), await hint(p));
    await shot(p, `kiste-marke-${p.tag}`);
    await use(p);
    if (!p.tablet) t.check('A · ist bereit', await until(p, (d) => d.use()?.none === true) === true);
  }
  for (const p of [A, B]) t.check(`${p.tag} · beide haben zugestimmt, der nächste Schritt läuft`, await until(p, (d, id) => d.step()?.id !== id, step) === true);
});

const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${J({ ...metrics, zeilen: t.lines }, null, 1)}\n`);
await closeAll(browser);
console.log(run.dir);
process.exit(failed ? 1 : 0);
