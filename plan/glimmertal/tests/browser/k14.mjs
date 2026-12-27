// k14.mjs — Glimmertal, Korrekturen H3, B18, H15, N10 und H21 in einer echten Partie zu zweit (A Computer und Gastgeberin, B Tablet und Gast).
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8114 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k14.mjs [laden] [tiere] [schlange] [kanne]
//
// Jeder Teil öffnet dieselbe gebaute Welt: ein trockener Morgen in Lindhain, Ole und Rosweth stehen in Reichweite, daneben ein Trog, eine
// Quelle und drei trockene Beete. Künstliche Laufzeit: __lag hält jede Nachricht des Datenkanals so viele Millisekunden zurück.
import fs from 'node:fs';
import path from 'node:path';
import { answerFigure, assertServer, closeAll, devApp, launch, mod, openContext, runDir, sleep, tally } from '../lib.mjs';
import { WIN, connect, dbg, loaded, sameLive, ses, stateIs, until, way } from './1i-licht-mess.mjs';
import { aim, face } from './2i-hof-hilfen.mjs';
import { open, playedWorld } from '../szenen/welt.mjs';

const { encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { weatherOf } = await import(mod('glimmer/content/farm.js'));
await assertServer();
const only = process.argv.slice(2);
const run = runDir('k14', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally(), J = JSON.stringify, logs = [], metrics = {};
const browser = await launch();
const TROUGH = [-13, 20, -30], WELL = [-14, 19, -35], BEDS = [[-13, 19, -32], [-13, 19, -31], [-12, 19, -32]], HOME_TROUGH = [13, 20, -11];
const BUSY = 'Einen Moment, die Verbindung kommt nicht nach.';
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 76 });
const key = (p, code) => p.page.keyboard.press(code).then(() => sleep(250));
const tap = (p, sel) => { const n = p.page.locator(`${WIN} ${sel}`); return p.tablet ? n.tap() : n.click(); };
const hint = (p) => p.page.evaluate((w) => document.querySelector(`${w} [data-glim-hint]:not([hidden])`)?.dataset.text ?? '', WIN);
const hintIs = async (p, want) => { for (let i = 0; i < 60; i++) { if (want.test(await hint(p))) return true; await sleep(50); } return false; };
const items = (p) => dbg(p, (d) => d.items());
const coins = (p) => dbg(p, (d) => d.coins());
const settled = (p) => until(p, (d) => !d.pending(), null, 15000);
const lag = (p, ms) => p.page.evaluate((ms) => { window.__lag = ms; }, ms);
const LAG = `{ const send = RTCDataChannel.prototype.send; let last = 0;
  RTCDataChannel.prototype.send = function (data) {
    if (!window.__lag && performance.now() >= last) return send.call(this, data);
    const copy = data instanceof ArrayBuffer ? data.slice(0) : ArrayBuffer.isView(data) ? data.slice() : data;
    last = Math.max(last, performance.now() + (window.__lag || 0));
    setTimeout(() => { if (this.readyState === 'open') send.call(this, copy); }, last - performance.now());
  }; }`;

/** Die Prüfwelt. more(records, a, b) ändert den Stand, a gehört der Gastgeberin. */
function worldWith(more) {
  const base = playedWorld('prolog', 'frei', { hour: 8 });
  let day = 3;
  while (weatherOf(base.seed, day) !== 'sun') day++;
  const s = playedWorld('prolog', 'frei', { hour: 8, day });
  const w = open(s), [a, b] = w.ids;
  for (const [pos, blockId] of [[TROUGH, 'block.trough'], [WELL, 'block.water'], ...BEDS.map((p) => [p, 'block.soil_sown'])]) s.blockEdits.push({ pos, blockId });
  s.blockEdits.sort((x, y) => x.pos[0] - y.pos[0] || x.pos[1] - y.pos[1] || x.pos[2] - y.pos[2]);
  Object.assign(s.actors[a], { pos: [-13.5, 20, -32.5] });
  Object.assign(s.actors[b], { pos: [-13.5, 20, -33.6] });
  s.records.purse.main.coins = 5000;
  s.records.field = Object.fromEntries(BEDS.map((pos) => [pos.join(), { pos, tilled: s.clock.tick, crop: { id: 'crop.carrot', by: a, days: 0 } }]));
  more?.(s.records, a, b);
  return s;
}
async function part(name, more, fn) {
  if (only.length && !only.includes(name)) return;
  t.note(`--- ${name}`);
  const t0 = Date.now(), pair = [];
  try {
    const world = worldWith(more);
    for (const [i, size] of [{ width: 1280, height: 800 }, { width: 1180, height: 820, hasTouch: true }].entries()) {
      const p = await openContext(browser, { ...size, tag: `${'AB'[i]}: `, init: { content: LAG } });
      p.tablet = !!i;
      p.tag = 'AB'[i];
      p.page.setDefaultTimeout(12000);
      pair.push(p);
      await devApp(p.page);
      await stateIs(p, 'menu');
    }
    const [A, B] = pair;
    await A.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: 'k14.world', mimeType: 'application/json', buffer: Buffer.from(encodeWorld(world)) });
    await A.page.locator(`${WIN} .glim-world [data-act="open-world"]`).first().click();
    await answerFigure(A.page);                          // Welt aus einer Datei (S6): Figur 1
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
const SHOP = '[data-view="village"]:not([hidden])';
async function visit(p, id) {
  const pos = await until(p, (d, id) => { const x = d.people().find((q) => q.id === id); return x?.activity === 'work' ? x.pos : null; }, id, 150000);
  if (!pos) throw new Error(`${id} kommt nicht zur Arbeit`);
  await face(p, [pos[0], pos[1] + 1.05, pos[2]]);
  if (!await until(p, (d, id) => d.use()?.panel === 'village' && d.use().personId === id, id)) throw new Error(`${id} nicht im Fadenkreuz: ${J(await dbg(p, (d) => [d.use(), d.me()]))}`);
  await dbg(p, (d) => d.act('use'));
  await p.page.locator(`${WIN} ${SHOP}`).waitFor();
  await tap(p, `${SHOP} [data-key="buy"]`);
}
const pick = (p) => p.page.evaluate(([w, s]) => { const r = document.querySelector(`${w} ${s}`); return { sel: r.dataset.sel, count: Number(r.dataset.count), text: r.querySelector('.glim-village-pick')?.innerText.replace(/\s+/g, ' ') ?? '' }; }, [WIN, SHOP]);
const leave = async (p) => { await key(p, 'Escape'); await p.page.locator(`${WIN} ${SHOP}`).waitFor({ state: 'hidden' }); };

// ---------- H3 und B18: Rosweths Laden ----------
await part('laden', null, async (A, B) => {
  for (const p of [B, A]) {
    const had = (await items(p))['item.seed.carrot'] ?? 0, purse = await coins(p);
    await visit(p, 'rosweth');
    await tap(p, `${SHOP} [data-key="shop.buy:item.seed.carrot"]`);
    const first = await pick(p);
    t.check(`${p.tag} · Möhrensaat nennt Jahreszeit und Dauer, bevor man kauft`, /Frühling · reif nach 4 Tagen/.test(first.text) && await coins(p) === purse, J(first));
    await tap(p, `${SHOP} [data-act="max"]`);
    t.check(`${p.tag} · „Alle“ stellt auf zwanzig`, (await pick(p)).count === 20);
    await shot(p, `laden-${p.tag}`);
    await tap(p, `${SHOP} [data-act="trade"]`);
    await settled(p);
    t.check(`${p.tag} · drei Tipps kaufen zwanzig Saaten`, ((await items(p))['item.seed.carrot'] ?? 0) === had + 20 && await coins(p) === purse - 200, J([had, (await items(p))['item.seed.carrot'], purse, await coins(p)]));
    await leave(p);
  }
});

// ---------- H15: ein Tier kaufen und einsetzen ----------
const full = (home, kind, n, from = 0) => Array.from({ length: n }, (_, i) => [`k14-${home.join('.')}-${i + from}`, { id: `k14-${home.join('.')}-${i + from}`, kind, home: [...home], born: 1, since: 0, mood: 3 }]);
await part('tiere', (r) => { r.animal = Object.fromEntries([...full(TROUGH, 'animal.goat', 2), ...full(HOME_TROUGH, 'animal.goat', 4)]); }, async (A, B) => {
  let left = 2;
  for (const p of [B, A]) {
    await visit(p, 'ole');
    await tap(p, `${SHOP} [data-key="shop.buy:item.animal.chicken"]`);
    const text = (await pick(p)).text;
    t.check(`${p.tag} · der Laden nennt die freien Plätze`, text.includes(left === 2 ? 'Bei euch sind noch 2 Plätze frei.' : 'Bei euch ist noch 1 Platz frei.'), text);
    await tap(p, `${SHOP} [data-act="trade"]`);
    await settled(p); await sleep(200);
    const says = await p.page.locator(`${WIN} ${SHOP}`).innerText();
    t.check(`${p.tag} · Ole sagt nach dem Kauf, wohin damit`, says.includes('Nehmt es in die Hand und bringt es an den Trog. Den Rest macht es selbst.'));
    await shot(p, `tier-gekauft-${p.tag}`);
    await leave(p);
    // in die Hand nehmen, über das Inventar wie eine Spielerin
    await dbg(p, (d) => d.openInventory());
    await tap(p, '.glim-inv [data-act="item"][data-item="item.animal.chicken"]');
    await tap(p, '.glim-inv [data-act="slot"][data-slot="7"]');
    await tap(p, '.glim-inv [data-act="done"]');
    await settled(p);
    await dbg(p, (d) => d.slot(7));
    await aim(p, BEDS[0]);
    const before = await dbg(p, (d) => d.sim.readState().rev);
    t.check(`${p.tag} · am Beet führt der Hinweis zum Trog`, await hintIs(p, /Zum Futtertrog bringen/), await hint(p));
    await shot(p, `tier-am-beet-${p.tag}`);
    await dbg(p, (d) => d.act('use')); await sleep(500);
    t.check(`${p.tag} · die Taste gießt und sät dort nicht`, !Object.values((await dbg(p, (d) => d.records())).field).some((f) => f.wet) && await dbg(p, (d) => d.panel()) === null, `Revision ${before}`);
    await aim(p, TROUGH);
    t.check(`${p.tag} · der Trog nennt seine Plätze`, await hintIs(p, left === 2 ? /Einsetzen · Huhn · noch 2 Plätze frei/ : /Einsetzen · Huhn · noch 1 Platz frei/), await hint(p));
    await shot(p, `tier-am-trog-${p.tag}`);
    await dbg(p, (d) => d.act('use')); await settled(p);
    left -= 1;
    for (const q of [A, B]) t.check(`${p.tag} setzt ein, ${q.tag} sieht das Huhn`, await until(q, (d, n) => Object.values(d.records().animal).filter((x) => x.kind === 'animal.chicken').length === n, 2 - left) === true);
  }
  await visit(A, 'ole');
  await tap(A, `${SHOP} [data-key="shop.buy:item.animal.chicken"]`);
  const text = (await pick(A)).text;
  t.check('vor dem Kauf ohne Platz warnt der Laden', text.includes('Bei euch ist kein Platz frei. Baut zuerst einen zweiten Trog.'), text);
  await shot(A, 'tier-kein-platz');
  await tap(A, `${SHOP} [data-act="trade"]`);
  await settled(A);
  await leave(A);
  await dbg(A, (d) => { const bar = d.bar(); bar[7] = 'item.animal.chicken'; d.request('inventory.bar', { bar }); d.slot(7); });
  await settled(A);
  await aim(A, TROUGH);
  t.check('fünftes Tier: Der volle Trog sagt, warum es nicht geht', await hintIs(A, /Hier ist kein Platz mehr frei\. Je Trog leben vier Tiere\./), await hint(A));
});

// ---------- N10: Schlange bei 300 ms Laufzeit ----------
const carryOf = (p, id) => dbg(p, (d, id) => d.records().fight?.[id]?.carry ?? null, id);
await part('schlange', (r, a, b) => {
  r.storySettings.main.peaceful = false;
  r.inventory[b].items['block.log'] = 40;
}, async (A, B) => {
  const me = await dbg(B, (d) => d.actorId);
  for (const p of [A, B]) await lag(p, 300);
  await sleep(600);
  const barSlot = (id) => dbg(B, (d, id) => d.bar().indexOf(id), id);
  await dbg(B, (d, i) => { d.slot(i); d.look(0, 1.2); }, await barSlot('block.plank'));
  await settled(B);

  // Herstellen von Hand: zehn schnelle Klicks
  await dbg(B, (d) => d.look(0, 0.9));
  await sleep(200);
  await dbg(B, (d) => d.act('craft'));
  await B.page.locator(`${WIN} [data-view="craft"][data-open="true"]`).waitFor();
  await tap(B, '[data-view="craft"] [data-recipe="recipe.plank"][data-act="recipe"]');
  const before = await items(B);
  const click = (n) => B.page.evaluate(async ([w, n]) => {
    const out = [];
    for (let i = 0; i < n; i++) { document.querySelector(`${w} [data-view="craft"] [data-act="make"]`).click(); await new Promise((r) => setTimeout(r, 20)); out.push(document.querySelector(`${w} [data-view="craft"] [data-say]`)?.textContent ?? ''); }
    return out;
  }, [WIN, n]);
  const said = await click(10);
  await shot(B, 'n10-meldung');
  t.check('acht schnelle Klicks bleiben ohne Meldung, der zehnte zeigt sie in der Tafel', said.slice(0, 9).every((x) => !x) && said[9] === BUSY, J(said));
  const arrived = await until(B, (d, n) => (d.items()['block.log'] === n && !d.pending() ? d.items() : null), before['block.log'] - 9, 20000);
  t.check('alle neun angenommenen Klicks kommen an, keiner doppelt', !!arrived && arrived['block.plank'] === before['block.plank'] + 36, J([before['block.log'], before['block.plank'], arrived]));
  await sleep(700);
  t.check('danach ist die Meldung weg', await B.page.locator(`${WIN} [data-view="craft"] [data-say]`).count() === 0 && (await items(B))['block.log'] === before['block.log'] - 9);

  // Laterne bei voller Schlange
  const lamp = await barSlot('block.lantern'), plank = await barSlot('block.plank');
  const wish = await dbg(B, (d, [lamp]) => { const out = []; for (let i = 0; i < 10; i++) out.push(d.request('craft.make', { recipeId: 'recipe.plank', count: 1 })); d.closeViews(); d.hud.setStatus(''); d.slot(lamp); return out; }, [lamp]);
  await sleep(150);
  const status = await B.page.evaluate((w) => document.querySelector(`${w} .glim-hud-status.is-on`)?.textContent ?? '', WIN);
  t.check('bei voller Schlange zur Laterne: keine Meldung, das Licht ist noch offen', wish.filter(Boolean).length === 9 && status === '' && await carryOf(A, me) === null, J({ wish, status }));
  const lit = await until(A, (d, id) => d.records().fight?.[id]?.carry === 'block.lantern', me, 15000);
  t.check('sobald Platz ist, meldet das Gerät die Laterne nach', lit === true);
  // hin und her, solange eine Meldung unterwegs ist: Es gilt, was zuletzt in der Hand liegt
  await settled(B);
  await dbg(B, async (d, [lamp, plank]) => { for (const s of [plank, lamp, plank, lamp]) { d.slot(s); await new Promise((r) => setTimeout(r, 90)); } }, [lamp, plank]);
  await sleep(3500);
  t.check('schnell hin und her: Es gilt das Licht in der Hand', await carryOf(A, me) === 'block.lantern' && await carryOf(B, me) === 'block.lantern');
  await dbg(B, async (d, [lamp, plank]) => { for (const s of [plank, lamp, plank]) { d.slot(s); await new Promise((r) => setTimeout(r, 90)); } }, [lamp, plank]);
  await sleep(3500);
  t.check('und ohne Licht ebenso', await carryOf(A, me) === null && await carryOf(B, me) === null);

  // B18 und Schlange: mehrere Stück, mehrmals schnell
  await visit(B, 'rosweth');
  await tap(B, `${SHOP} [data-key="shop.buy:item.seed.carrot"]`);
  for (let i = 0; i < 6; i++) await tap(B, `${SHOP} [data-act="more"]`);
  const seeds = (await items(B))['item.seed.carrot'], purse = await coins(B);
  const notes = await B.page.evaluate(async ([w, s]) => { const out = []; for (let i = 0; i < 10; i++) { document.querySelector(`${w} ${s} [data-act="trade"]`).click(); await new Promise((r) => setTimeout(r, 20)); out.push(document.querySelector(`${w} ${s}`).innerText.includes('Einen Moment, die Verbindung')); } return out; }, [WIN, SHOP]);
  await shot(B, 'n10-laden');
  const bought = await until(B, (d, n) => (d.items()['item.seed.carrot'] === n && !d.pending() ? true : null), seeds + 63, 20000);
  await sleep(900);
  t.check('Laden: neun Käufe zu je sieben Stück kommen genau einmal an, der zehnte meldet sich', bought === true && !notes[8] && notes[9] && (await items(B))['item.seed.carrot'] === seeds + 63 && await coins(B) === purse - 630 && await coins(A) === purse - 630, J({ seeds, jetzt: (await items(B))['item.seed.carrot'], purse, kasse: await coins(B), notes }));

  // Einkaufen, während gemeinsam gesichert wird (k02)
  await ses(B, (s) => { const st = s.net.store, put = st.put; st.put = async (cp) => (await Promise.all([put.call(st, cp), new Promise((r) => setTimeout(r, 1500))]))[0]; });
  for (const p of [B, A]) {
    if (p === A) { await leave(B); await visit(A, 'rosweth'); await tap(A, `${SHOP} [data-key="shop.buy:item.seed.carrot"]`); }
    const had = (await items(p))['item.seed.carrot'], money = await coins(p), count = (await pick(p)).count;
    const saving = ses(A, (s) => s.saveTogether());
    if (!await stateIs(A, 'saving', 4000)) throw new Error(`Sichern beginnt nicht: ${await A.page.evaluate((w) => document.querySelector(`${w} .glim`).dataset.state, WIN)}`);
    await sleep(400);
    const open = await p.page.evaluate(([w, s]) => { const b = document.querySelector(`${w} ${s} [data-act="trade"]`); for (let i = 0; i < 3; i++) document.querySelector(`${w} ${s} [data-act="trade"]`).click(); return !!b; }, [WIN, SHOP]);
    const ok = await saving;
    await sleep(2600); await settled(p);
    t.check(`${p.tag} kauft beim Sichern dreimal ${count}: Alles kommt danach genau einmal an`, open && ok === true && (await items(p))['item.seed.carrot'] === had + 3 * count && await coins(p) === money - 30 * count && await coins(p === A ? B : A) === money - 30 * count, J([had, (await items(p))['item.seed.carrot'], money, await coins(p)]));
  }
  await leave(A);
  for (const p of [A, B]) await lag(p, 0);
  await sleep(1000);
});

// ---------- H21: die Kanne ----------
const slotOf = (p) => p.page.evaluate((w) => { const n = document.querySelector(`${w} .glim-hud-slot[data-block="item.tool.can.wood"]`), bar = n?.querySelector('.glim-hud-fill'); return n && { fill: Number(n.dataset.fill), dry: n.classList.contains('is-dry'), label: n.getAttribute('aria-label'), breit: Math.round(100 * bar.firstElementChild.getBoundingClientRect().width / bar.getBoundingClientRect().width) }; }, WIN);
await part('kanne', (r, a, b) => { r.can = { [a]: { water: 3 }, [b]: { water: 1 } }; }, async (A, B) => {
  await sleep(400);
  for (const [p, water, beds] of [[A, 3, [BEDS[0], BEDS[1]]], [B, 1, [BEDS[2]]]]) {
    await dbg(p, (d) => d.slot(d.bar().indexOf('item.tool.can.wood')));
    let left = water;
    const s0 = await slotOf(p);
    t.check(`${p.tag} · der Platz zeigt und nennt den Stand`, s0.fill === left / 10 && Math.abs(s0.breit - left * 10) <= 2 && s0.label.endsWith(`Holzkanne, ${left} von 10`), J(s0));
    for (const bed of beds) {
      await aim(p, [bed[0], bed[1] + 0.1, bed[2]]);
      t.check(`${p.tag} · am trockenen Beet steht „noch ${left} Mal“`, await hintIs(p, new RegExp(`Gießen · noch ${left} Mal`)), await hint(p));
      await dbg(p, (d) => d.act('use')); await settled(p); await sleep(350);
      left -= 1;
      const s = await slotOf(p);
      t.check(`${p.tag} · nach dem Gießen sinkt der Balken`, s.fill === left / 10 && Math.abs(s.breit - left * 10) <= 2 && s.dry === (left === 0), J(s));
    }
    await shot(p, `kanne-${p.tag}`);
    await aim(p, [WELL[0], WELL[1] - 0.1, WELL[2]]);
    t.check(`${p.tag} · am Wasser: „Kanne füllen“`, await hintIs(p, /Kanne füllen/), await hint(p));
    await dbg(p, (d) => d.act('use')); await settled(p); await sleep(350);
    const f = await slotOf(p);
    t.check(`${p.tag} · danach ist sie voll`, f.fill === 1 && f.breit >= 98 && !f.dry && f.label.endsWith('10 von 10'), J(f));
  }
});
await part('leer', (r, a, b) => { r.can = { [a]: { water: 0 } }; }, async (A, B) => {
  for (const p of [A, B]) {
    await dbg(p, (d) => d.slot(d.bar().indexOf('item.tool.can.wood')));
    await aim(p, [BEDS[0][0], BEDS[0][1] + 0.1, BEDS[0][2]]);
    t.check(`${p.tag} · leer: Der Hinweis führt zum Wasser, der Rand ist gestrichelt`, await hintIs(p, /^Kanne leer · am Wasser füllen$/) && (await slotOf(p)).dry, J([await hint(p), await slotOf(p)]));
    await sleep(300);
    await shot(p, `kanne-leer-${p.tag}`);
  }
});

fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${J({ ...metrics, zeilen: t.lines }, null, 1)}\n`);
const failed = t.done(logs);
await closeAll(browser);
console.log(run.dir);
process.exit(failed ? 1 : 0);
