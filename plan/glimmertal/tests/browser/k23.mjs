// k23.mjs — Glimmertal, Korrekturen H7, H8, H9, H11 und H12 in einer echten Partie zu zweit (A Computer und Gastgeberin, B Tablet und Gast).
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8123 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k23.mjs [umbau] [graben] [hof]
//
// Gezielt und gedrückt wird wie am Gerät (echt.mjs): Maus und Tasten bei A, Finger bei B.
// umbau: Trog, Fass und Bienenstock abbauen, Hinweis am hungrigen Tier, Trog versetzen, am Morgen frisst die Kuh
// graben: Baum und Möhre ausgraben mit Rückfrage, reif nur ernten, am ausgewachsenen Baum kein Gießen
// hof: Eisenhacke drei Felder, Glimmerhacke neun, mit Saat eines · vier Bienenstöcke an drei Blumen
import path from 'node:path';
import { answerFigure, assertServer, closeAll, devApp, launch, mod, openContext, runDir, sleep, tally } from '../lib.mjs';
import { WIN, connect, dbg, loaded, sameLive, stateIs, until, way } from './1i-licht-mess.mjs';
import { aim, asPlayer, choose, finish, press, setBlock, turn } from './echt.mjs';
import { open, playedWorld } from '../szenen/welt.mjs';

const { encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { tickAt } = await import(mod('glimmer/sim/clock.js'));
const { animalPose } = await import(mod('glimmer/content/farm.js'));
await assertServer();
const only = process.argv.slice(2);
const run = runDir('k23', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally(), J = JSON.stringify, logs = [], metrics = {};
const browser = await launch();
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 76 });
const hint = (p) => p.page.evaluate((w) => document.querySelector(`${w} [data-glim-hint]:not([hidden])`)?.dataset.text ?? '', WIN);
const hintIs = async (p, want, ms = 4000) => { for (const end = Date.now() + ms; Date.now() < end;) { if (await hint(p) === want) return true; await sleep(50); } return false; };
const settled = (p) => until(p, (d) => !d.pending(), null, 15000);
const listen = (p) => p.page.evaluate((w) => {
  const n = document.querySelector(`${w} .glim-hud-status`);
  window.__said = [];
  new MutationObserver(() => window.__said.push(n.textContent)).observe(n, { childList: true, characterData: true, subtree: true });
}, WIN);
const said = (p, text) => p.page.evaluate((text) => window.__said.filter((x) => x === text).length, text);
const hears = async (p, text, ms = 6000) => { for (const end = Date.now() + ms; Date.now() < end;) { if (await said(p, text)) return true; await sleep(60); } return false; };
const heard = (p) => p.page.evaluate(() => window.__said.slice(-4));
const top = ([x, y, z]) => [x + 0.5, y + 0.98, z + 0.5];
const field = (p, pos) => dbg(p, (d, k) => d.records().field[k] ?? null, pos.join());
const fields = (p) => dbg(p, (d) => Object.keys(d.records().field).sort());
const both = (A, B, fn, arg) => Promise.all([A, B].map((p) => until(p, fn, arg, 8000))).then((r) => r.every(Boolean));

/** Beide auf einer freien Wiese in Lindhain am 3. Frühling, 9 Uhr. more(s, a, b, put) ergänzt Blöcke, Taschen und Datensätze. */
const AT = { a: [-13.5, 20, -32.5], b: [-13.5, 20, -34.5] };
function meadow(more) {
  const s = playedWorld('prolog', 'frei', { day: 3, hour: 10 }), [a, b] = open(s).ids;
  s.clock.tick = tickAt(3, 9, 0);
  for (const k of ['calendar', 'farmday', 'tradeday']) s.records[k] = { main: { day: 3 } };
  Object.assign(s.actors[a], { pos: AT.a }); Object.assign(s.actors[b], { pos: AT.b });
  const cells = new Map(s.blockEdits.map((e) => [e.pos.join(), e]));
  const put = (pos, blockId) => cells.set(pos.join(), { pos, blockId });
  for (let x = -19; x <= -8; x++) for (let z = -39; z <= -28; z++) { put([x, 19, z], 'block.grass'); for (const y of [20, 21, 22]) put([x, y, z], 'block.air'); }
  s.records.field = {}; s.records.animal = {};
  more(s, a, b, put);
  s.blockEdits = [...cells.values()].sort((x, y) => x.pos[0] - y.pos[0] || x.pos[1] - y.pos[1] || x.pos[2] - y.pos[2]);
  return s;
}
const bag = (s, id, items) => { s.records.inventory[id] = { items, bar: [...Object.keys(items), ...Array(9).fill(null)].slice(0, 9) }; };
const bed = (s, put, pos, crop) => { put(pos, 'block.soil_sown'); s.records.field[pos.join()] = { pos, tilled: 0, crop: { sown: 0, by: Object.keys(s.actors)[0], days: 1, ...crop } }; };

async function part(name, world, fn) {
  if (only.length && !only.includes(name)) return;
  t.note(`--- ${name}`);
  const t0 = Date.now(), pair = [];
  try {
    for (const [i, size] of [{ width: 1280, height: 800 }, { width: 1180, height: 820, hasTouch: true }].entries()) {
      const p = await asPlayer(await openContext(browser, { ...size, tag: `${'AB'[i]}: `, hints: false }), { name: 'AB'[i], touch: !!i });
      p.page.setDefaultTimeout(12000);
      pair.push(p);
      await devApp(p.page);
      await stateIs(p, 'menu');
    }
    const [A, B] = pair;
    await A.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: 'k23.world', mimeType: 'application/json', buffer: Buffer.from(encodeWorld(world)) });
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
    for (const p of pair) await shot(p, `abbruch-${name}-${p.name}`).catch(() => {});
  }
  metrics[`${name}Sekunden`] = Math.round((Date.now() - t0) / 1000);
  for (const p of pair) { logs.push(...p.logs); await p.close(); }
}
/** Schaut dem gehenden Tier nach, bis der Hinweis dasteht. */
async function watch(p, id, want) {
  for (let i = 0; i < 25; i++) {
    const [animal, tick] = await dbg(p, (d, id) => [d.records().animal[id], d.tick()], id);
    const { pos } = animalPose(animal, tick + 4);
    await turn(p, [pos[0], pos[1] + 0.45, pos[2]], { tol: 0.03 });
    if (await hintIs(p, want, 250)) return true;
  }
  return false;
}

// ---------- H7 ----------
const T1 = [-11, 20, -31], T2 = [-12, 20, -30], BARREL = [-15, 20, -36], HIVE = [-12, 20, -36];
/** Kennung eines Tiers, das in der ersten Minute nah genug vor from bleibt, um es anzusehen. */
function near(kind, home, from) {
  for (let i = 0; i < 100000; i++) {
    const id = `k23-${kind}-${i}`, far = Array.from({ length: 14 }, (_, n) => animalPose({ id, kind: `animal.${kind}`, home }, tickAt(3, 9, 0) + n * 100).pos).map((q) => Math.hypot(q[0] - from[0], q[2] - from[2]));
    if (far.every((d) => d > 1.4 && d < 3)) return id;
  }
  throw new Error(`kein Platz für ${kind}`);
}
const COW = near('cow', T1, AT.a), GOAT = near('goat', [-16, 20, -33], AT.b);
await part('umbau', meadow((s, a, b, put) => {
  put(T1, 'block.trough'); put(BARREL, 'block.barrel'); put(HIVE, 'block.hive');
  bag(s, a, { 'item.feed': 6 }); bag(s, b, {});
  s.records.trough = { [T1.join()]: { pos: T1, feed: 12 } };
  s.records.station = { [BARREL.join()]: { pos: BARREL, recipeId: 'recipe.food.goat_cheese', ready: 9 } };
  s.records.hive = { [HIVE.join()]: { pos: HIVE, since: 4, ready: true } };
  s.records.animal = Object.fromEntries([[COW, 'cow', T1], [GOAT, 'goat', [-16, 20, -33]]].map(([id, kind, home]) => [id, { id, kind: `animal.${kind}`, home, born: 1, since: 0, mood: 0, fed: 1 }]));
}), async (A, B) => {
  t.check('A · hungrige Kuh: „Streicheln · Kuh, hungrig“', await watch(A, COW, 'Streicheln · Kuh, hungrig'), await hint(A));
  await shot(A, 'umbau-hungrig-A');
  t.check('B · Ziege ohne Trog: „Ziege sucht einen Trog“', await watch(B, GOAT, 'Ziege sucht einen Trog'), await hint(B));
  await shot(B, 'umbau-sucht-B');
  await aim(A, T1);
  await press(A, 'break');
  const TOLD = 'Eingepackt: 12 Futter. Die Tiere suchen sich morgen früh den nächsten Trog.';
  t.check('A · Trog abgebaut: Futter eingepackt, Satz zu den Tieren, nur bei A', await hears(A, TOLD) && await said(B, TOLD) === 0, J(await heard(A)));
  await shot(A, 'umbau-trog-A');
  t.check('das Futter liegt in der Tasche, der Datensatz ist auf beiden Geräten weg', await dbg(A, (d) => d.items()['item.feed']) === 18 && await both(A, B, (d, k) => !d.records().trough[k], T1.join()));
  await aim(B, BARREL);
  await press(B, 'break');
  t.check('B · Fass abgebaut: „Eingepackt: 2 Ziegenmilch“', await hears(B, 'Eingepackt: 2 Ziegenmilch'), J(await heard(B)));
  await shot(B, 'umbau-fass-B');
  await aim(B, HIVE);
  await press(B, 'break');
  t.check('B · voller Bienenstock: „Eingepackt: 1 Honig“', await hears(B, 'Eingepackt: 1 Honig'), J(await heard(B)));
  t.check('Fass und Stock lassen keinen Datensatz zurück', await both(A, B, (d, [f, h]) => !d.records().station[f] && !d.records().hive[h], [BARREL.join(), HIVE.join()]));
  await setBlock(A, [T2[0], 19, T2[2]], 'block.trough');
  await choose(A, 'item.feed');
  await aim(A, T2);
  await press(A, 'use');
  await settled(A);
  await dbg(A, (d, tick) => d.setClock(tick), tickAt(3, 1, 58));
  t.check('am Morgen fressen Kuh und Ziege am versetzten Trog', await both(A, B, (d, [home, ids]) => ids.every((id) => { const x = d.records().animal[id]; return x.home.join() === home && x.fed === 4; }), [T2.join(), [COW, GOAT]]), J(await dbg(B, (d) => d.records().animal)));
  t.check('fünf Futter lagen drin, zwei bleiben', await dbg(B, (d, k) => d.records().trough[k]?.feed, T2.join()) === 2);
});

// ---------- H8, H12 ----------
const OWN = { A: { tree: [-12, 19, -31], herb: [-13, 19, -30], ripe: [-14, 19, -30], old: [-15, 19, -31] }, B: { tree: [-12, 19, -36], herb: [-13, 19, -37], ripe: [-14, 19, -37], old: [-15, 19, -36] } };
await part('graben', meadow((s, a, b, put) => {
  for (const [id, own] of [[a, OWN.A], [b, OWN.B]]) {
    bed(s, put, own.tree, { id: 'crop.apple', days: 3 }); bed(s, put, own.herb, { id: 'crop.carrot' });
    bed(s, put, own.ripe, { id: 'crop.carrot', days: 4, ripe: true }); bed(s, put, own.old, { id: 'crop.apple', days: 20 });
    bag(s, id, { 'item.tool.can.wood': 1 });
    (s.records.can ??= {})[id] = { water: 8 };
  }
}), async (A, B) => {
  const ASK = 'Apfelbaum ausgraben? Noch einmal abbauen.';
  for (const p of [A, B]) {
    const own = OWN[p.name], before = J(await field(p, own.tree));
    await choose(p, 'item.tool.can.wood');
    await aim(p, own.old, top(own.old)); await sleep(300);
    t.check(`${p.name} · ausgewachsener Baum: kein Angebot zum Gießen`, await hint(p) === '' && await dbg(p, (d) => d.use()?.none) === true, await hint(p));
    await aim(p, own.herb, top(own.herb));
    t.check(`${p.name} · wachsende Möhre: „Gießen · noch 8 Mal“`, await hintIs(p, 'Gießen · noch 8 Mal'), await hint(p));
    await aim(p, own.tree, top(own.tree));
    await press(p, 'break');
    t.check(`${p.name} · erstes Abbauen fragt nur nach`, await hears(p, ASK), J(await heard(p)));
    await shot(p, `graben-frage-${p.name}`);
    await sleep(3300);
    await press(p, 'break');
    await sleep(500);
    t.check(`${p.name} · nach mehr als drei Sekunden fragt es wieder, der Baum steht noch`, await said(p, ASK) >= 1 && J(await field(p, own.tree)) === before && !await dbg(p, (d) => d.items()['item.seed.apple']));
    await press(p, 'break');
    t.check(`${p.name} · das zweite Abbauen gräbt aus: genau ein Setzling, leeres Beet auf beiden Geräten`, await until(p, (d) => d.items()['item.seed.apple'] === 1) === true
      && await both(A, B, (d, [pos, k]) => d.block(...pos) === 'block.soil' && d.records().field[k] && !d.records().field[k].crop, [own.tree, own.tree.join()]));
    await shot(p, `graben-weg-${p.name}`);
    await choose(p, 'item.seed.apple');
    await aim(p, own.tree, top(own.tree));
    t.check(`${p.name} · das Beet ist sofort wieder besäbar`, await hintIs(p, 'Säen · Apfelsetzling'), await hint(p));
    await press(p, 'use');
    t.check(`${p.name} · der Baum steht wieder`, await both(A, B, (d, k) => d.records().field[k]?.crop?.id === 'crop.apple', own.tree.join()));
    await aim(p, own.herb, top(own.herb));
    await press(p, 'break');
    t.check(`${p.name} · „Möhre ausreißen? Noch einmal abbauen.“`, await hears(p, 'Möhre ausreißen? Noch einmal abbauen.'));
    await aim(p, own.ripe, top(own.ripe));
    await press(p, 'break');
    t.check(`${p.name} · reif: „Erst ernten.“, beide Möhren stehen noch`, await hears(p, 'Erst ernten.') && !!(await field(p, own.herb)).crop && !!(await field(p, own.ripe)).crop);
  }
});

// ---------- H11, H9 ----------
const HIVES = [-16, -15, -14, -13].map((x) => [x, 20, -37]), FLOWERS = [-16, -15, -14].map((x) => [x, 19, -36]);
await part('hof', meadow((s, a, b, put) => {
  for (const p of HIVES) put(p, 'block.hive');
  for (const p of FLOWERS) bed(s, put, p, { id: 'crop.marigold', days: 5, ripe: true });
  bag(s, a, { 'item.tool.hoe.iron': 1, 'item.seed.carrot': 2 }); bag(s, b, { 'item.tool.hoe.glimmer': 1 });
}), async (A, B) => {
  const base = await fields(A), more = async (p) => (await fields(p)).filter((k) => !base.includes(k));
  await choose(A, 'item.seed.carrot');
  await aim(A, [-12, 19, -33], top([-12, 19, -33]));
  t.check('A · mit Saat in der Hand: ein Feld', await hintIs(A, 'Hacken'), await hint(A));
  await choose(A, 'item.tool.hoe.iron');
  t.check('A · mit der Eisenhacke: „Hacken · 3 Felder“', await hintIs(A, 'Hacken · 3 Felder'), await hint(A));
  await shot(A, 'hof-eisen-hinweis-A');
  await press(A, 'use');
  const ROW = ['-10,19,-33', '-11,19,-33', '-12,19,-33'];
  t.check('A · eine Dreierreihe von der Figur weg, auf beiden Geräten', await both(A, B, (d, row) => row.every((k) => d.records().field[k]), ROW) && J(await more(A)) === J(ROW), J(await more(A)));
  await shot(A, 'hof-eisen-A');
  await choose(B, 'item.tool.hoe.glimmer');
  await aim(B, [-12, 19, -35], top([-12, 19, -35]));
  t.check('B · mit der Glimmerhacke: „Hacken · 9 Felder“', await hintIs(B, 'Hacken · 9 Felder'), await hint(B));
  await press(B, 'use');
  t.check('B · drei mal drei', await until(A, (d, n) => Object.keys(d.records().field).length === n, base.length + 12) === true, J(await more(A)));
  await shot(B, 'hof-glimmer-B');
  // Schlüsselreihenfolge als Text: -13 zuerst, -16 zuletzt. Der letzte Stock geht leer aus
  await aim(B, HIVES[3]);
  await press(B, 'use');
  t.check('B · versorgter Stock: schau morgen wieder', await hears(B, 'Noch nicht so weit – schau morgen wieder.'), J(await heard(B)));
  await aim(B, HIVES[0]);
  await press(B, 'use');
  t.check('B · vierter Stock an drei Blumen: es fehlen Blumen', await hears(B, 'Die Bienen brauchen mehr blühende Blumen im Umkreis.'), J(await heard(B)));
  await shot(B, 'hof-bienen-B');
  await dbg(A, (d, tick) => d.setClock(tick), tickAt(3, 1, 58));
  t.check('am Morgen haben genau drei Stöcke gesammelt', await both(A, B, (d, keys) => JSON.stringify(keys.map((k) => d.records().hive[k]?.since)) === '[0,1,1,1]', HIVES.map((p) => p.join())), J(await dbg(B, (d) => d.records().hive)));
});

const failed = finish(t, run, metrics, logs, 'python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k23.mjs');
await closeAll(browser);
console.log(run.dir);
process.exit(await failed ? 1 : 0);
