// k22.mjs — Glimmertal, Korrekturen H1, H4, H5 und H6 in einer echten Partie zu zweit (A Computer und Gastgeberin, B Tablet und Gast).
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8122 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k22.mjs [eisen] [glimmer] [imker] [kiste]
//
// eisen, glimmer: am gewachsenen Erz unter Tage fehlt B die Spitzhacke, A hat sie (H1)
// imker: gesperrtes Rezept, Auftrag, „Neues Rezept“ auf beiden Geräten, Herstellen, zwei Lieblingsgeschenke, Ankauf (H4, H5)
// kiste: Waffen in der Versandkiste und an der Schmiede gesperrte Glimmerrezepte (H1, H5), Sonnenblumenbrot mit neuem Preis (H6)
import fs from 'node:fs';
import path from 'node:path';
import { answerFigure, assertServer, closeAll, devApp, launch, mod, openContext, runDir, sleep, tally } from '../lib.mjs';
import { WIN, connect, dbg, loaded, sameLive, stateIs, until, way } from './1i-licht-mess.mjs';
import { aim, face } from './2i-hof-hilfen.mjs';
import { open, playedWorld } from '../szenen/welt.mjs';

const { encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { tickAt } = await import(mod('glimmer/sim/clock.js'));
const { travelCells } = await import(mod('glimmer/sim/story.js'));
await assertServer();
const only = process.argv.slice(2);
const run = runDir('k22', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally(), J = JSON.stringify, logs = [], metrics = {};
const browser = await launch();
const SIZES = { tablet: { width: 1180, height: 820 }, quer: { width: 844, height: 390 }, hoch: { width: 390, height: 844 } };
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 76 });
const tap = (p, sel) => { const n = p.page.locator(`${WIN} ${sel}`).first(); return p.tablet ? n.tap() : n.click(); };
const settled = (p) => until(p, (d) => !d.pending(), null, 15000);
const plain = (p, sel) => p.page.evaluate(([w, s]) => { const e = document.querySelector(`${w} ${s}`); return e?.getClientRects().length ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, [WIN, sel]);
const shows = async (p, sel, text, ms = 5000) => { for (const end = Date.now() + ms; Date.now() < end;) { if ((await plain(p, sel)).includes(text)) return true; await sleep(60); } return false; };
/** Liegt sel ganz im Bild, ist es nirgends breiter als sein Kasten und deckt keine Tafel des Spiels es zu? */
const fits = (p, sel) => p.page.evaluate(([w, s]) => { const n = document.querySelector(`${w} ${s}`), r = n?.getBoundingClientRect(), g = document.querySelector(`${w} .glim-play`).getBoundingClientRect();
  return !!r?.width && r.left >= g.left - 1 && r.right <= g.right + 1 && r.top >= g.top - 1 && r.bottom <= g.bottom + 1 && n.scrollWidth <= n.clientWidth + 1 && !document.querySelector(`${w} .glim-turn`); }, [WIN, sel]);
/** Neues Format. Am Handy quer bittet Glimmertal um Hochformat (B15), dort tippt B einmal „Trotzdem weiter“. */
async function resize(p, box) {
  await p.page.setViewportSize(box); await sleep(600);
  const go = p.page.locator(`${WIN} .glim-turn button`);
  if (await go.count()) { await go.first().tap(); await sleep(300); }
}
/** B in drei Formaten, danach wieder am Tablet. */
async function formats(p, name, sel) {
  for (const [size, box] of Object.entries(SIZES)) {
    await resize(p, box);
    await shot(p, `${name}-${size}`);
    t.check(`${name} passt ins Bild · ${size}`, await fits(p, sel));
  }
  await p.page.setViewportSize(SIZES.tablet); await sleep(400);
}
const items = (p) => dbg(p, (d) => d.items());
const STATUS = '.glim-hud-status', SHOP = '[data-view="village"]:not([hidden])', CRAFT = '[data-view="craft"]', CRATE = '[data-view="crate"]';
const listen = (p) => p.page.evaluate((w) => {
  const n = document.querySelector(`${w} .glim-hud-status`);
  window.__said = [];
  new MutationObserver(() => window.__said.push(n.textContent)).observe(n, { childList: true, characterData: true, subtree: true });
}, WIN);
const hears = async (p, text, ms = 6000) => { for (const end = Date.now() + ms; Date.now() < end;) { if (await p.page.evaluate((x) => window.__said.includes(x), text)) return true; await sleep(60); } return false; };
const close = async (p) => { await p.page.keyboard.press('Escape'); await until(p, (d) => !d.panel()); };

function put(s, blocks) {
  for (const [pos, blockId] of blocks) { s.blockEdits = s.blockEdits.filter((e) => e.pos.join() !== pos.join()); s.blockEdits.push({ pos, blockId }); }
  s.blockEdits.sort((x, y) => x.pos[0] - y.pos[0] || x.pos[1] - y.pos[1] || x.pos[2] - y.pos[2]);
}
const start = () => playedWorld('prolog', 'frei', { day: 3, hour: 10 });
const at = (s, id, [x, y, z]) => Object.assign(s.actors[id], { pos: [x + 0.5, y, z + 0.5] });
async function part(name, build, fn) {
  if (only.length && !only.includes(name)) return;
  t.note(`--- ${name}`);
  const t0 = Date.now(), pair = [];
  try {
    const world = build();
    for (const [i, size] of [{ width: 1280, height: 800 }, { ...SIZES.tablet, hasTouch: true }].entries()) {
      const p = await openContext(browser, { ...size, tag: `${'AB'[i]}: ` });
      p.tablet = !!i;
      p.tag = 'AB'[i];
      p.page.setDefaultTimeout(12000);
      pair.push(p);
      await devApp(p.page);
      await stateIs(p, 'menu');
    }
    const [A, B] = pair;
    await A.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: 'k22.world', mimeType: 'application/json', buffer: Buffer.from(encodeWorld(world)) });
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

// ---------- H1: Erz braucht sein Werkzeug ----------
/** Gewachsenes Erz der Welt, das an eine begehbare Zelle grenzt, dahinter noch eine. */
function oreSpot(s, blockId) {
  const w = open(s), air = (c) => w.world.getBlock(...c) === 'block.air';
  const free = ([x, y, z]) => air([x, y, z]) && air([x, y + 1, z]) && w.blocks.list[w.blocks.index[w.world.getBlock(x, y - 1, z)]].solid;
  const { min, max } = s.bounds;
  for (let x = min[0] + 2; x < max[0] - 2; x++) for (let z = min[2] + 2; z < max[2] - 2; z++) for (let y = min[1] + 1; y < max[1] - 2; y++) {
    if (w.world.getBlock(x, y, z) !== blockId) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const cells = [[x + dx, y, z + dz], [x + 2 * dx, y, z + 2 * dz]];
      if (cells.every(free)) return { ore: [x, y, z], cells };
    }
  }
  throw new Error(`kein freies ${blockId}`);
}
for (const [name, blockId, needs, less] of [['eisen', 'block.ore_iron', 'copper', 'wood'], ['glimmer', 'block.ore_glimmer', 'iron', 'copper']]) {
  let spot;
  await part(name, () => {
    const s = start(), ids = open(s).ids;
    spot = oreSpot(s, blockId);
    // Eine Zelle für beide: B steht vorn, A dahinter und schaut über sie hinweg
    ids.forEach((id, i) => at(s, id, spot.cells[1 - i]));
    s.records.inventory[ids[0]].items[`item.tool.pick.${needs}`] = 1;
    s.records.inventory[ids[1]].items[`item.tool.pick.${less}`] = 1;
    return s;
  }, async (A, B) => {
    const text = `Dafür braucht ihr eine ${name === 'eisen' ? 'Kupferspitzhacke' : 'Eisenspitzhacke'}.`;
    const mid = spot.ore.map((v) => v + 0.5);
    await face(B, mid);
    const energy = await dbg(B, (d) => d.energy().value);
    await sleep(300);
    await dbg(B, (d) => d.act('break'));
    t.check(`B · ohne die Spitzhacke: „${text}“`, await hears(B, text), J([await dbg(B, (d) => [d.target(), d.lastResult()])]));
    t.check('B · das Erz steht noch, die Kraft bleibt', await dbg(B, (d, p) => d.block(...p), spot.ore) === blockId && await dbg(B, (d) => d.energy().value) === energy);
    for (const [size, box] of Object.entries(SIZES)) {
      await resize(B, box);
      await dbg(B, (d) => d.act('break'));
      t.check(`Meldung am Erz passt ins Bild · ${size}`, await shows(B, STATUS, text) && await fits(B, STATUS));
      await shot(B, `erz-${name}-${size}`);
    }
    await B.page.setViewportSize(SIZES.tablet);
    // A baut dasselbe Erz mit ihrer Spitzhacke ab
    await face(A, mid);
    await sleep(300);
    await shot(A, `erz-${name}-computer`);
    await dbg(A, (d) => d.act('break'));
    await settled(A);
    for (const p of [A, B]) t.check(`${p.tag} · mit As Spitzhacke ist das Erz abgebaut`, await until(p, (d, q) => d.block(...q) === 'block.air', spot.ore) === true, J(await dbg(p, (d) => d.lastResult())));
    t.check('A · hat ein Erz und weniger Kraft', (await items(A))[blockId] === 1 && await dbg(A, (d) => d.energy().value) < 100);
  });
}

// ---------- H4 und H5: Anselm ----------
const HONEY = 'recipe.food.lavender_honey';
async function visit(p, id) {
  const pos = await until(p, (d, id) => { const x = d.people().find((q) => q.id === id); return x?.activity === 'work' ? x.pos : null; }, id, 60000);
  if (!pos) throw new Error(`${id} ist nicht bei der Arbeit`);
  await face(p, [pos[0], pos[1] + 1.05, pos[2]]);
  if (!await until(p, (d, id) => d.use()?.personId === id, id)) throw new Error(`${id} nicht im Fadenkreuz: ${J(await dbg(p, (d) => [d.use(), d.me()]))}`);
  await dbg(p, (d) => d.act('use'));
  await p.page.locator(`${WIN} ${SHOP}`).waitFor();
}
const recipe = async (p, id) => { await tap(p, `${CRAFT} [data-act="recipe"][data-recipe="${id}"]`); return { row: await plain(p, `${CRAFT} [data-act="recipe"][data-recipe="${id}"]`), sel: await plain(p, `${CRAFT} .glim-pan-sel`), off: await p.page.locator(`${WIN} ${CRAFT} .glim-pan-do button.main`).isDisabled() }; };
await part('imker', () => {
  const s = start(), w = open(s);
  const spot = w.village.personAt('anselm', tickAt(3, 10), s.records).pos.map(Math.floor);
  const near = travelCells((p) => w.world.getBlock(...p), w.blocks, spot, 2);
  w.ids.forEach((id, i) => {
    at(s, id, near[i]);
    Object.assign(s.records.inventory[id].items, { 'item.crop.lavender': 3, 'item.honey': 1, 'item.crop.marigold': 3, 'item.crop.chamomile': 2 });
  });
  s.records.villageQuest = { anselm: { stage: 'accepted', day: 2 } };
  return s;
}, async (A, B) => {
  for (const p of [A, B]) {
    await dbg(p, (d) => d.act('craft'));
    const r = await recipe(p, HONEY);
    t.check(`${p.tag} · Lavendelhonig: „Rezept fehlt“ und wer es zeigt`, r.row.includes('Rezept fehlt') && r.sel.includes('Anselm zeigt es euch nach seinem Auftrag „Farbe am Bienenstand“.') && r.off, J(r));
    await shot(p, `rezept-fehlt-${p.tag}`);
    if (p.tablet) await formats(p, 'rezept-fehlt', CRAFT);
    await close(p);
  }
  await visit(A, 'anselm');
  const card = await plain(A, `${SHOP} [data-id="talk"]`);
  t.check('A · zwei Knöpfe für zwei Lieblingsgeschenke', card.includes('Ringelblume schenken') && card.includes('Lavendel schenken'), card);
  await shot(A, 'geschenke-computer');
  await tap(A, `${SHOP} [data-key="village.quest.complete:"]`);
  await settled(A);
  await close(A);
  for (const p of [A, B]) t.check(`${p.tag} · liest „Neues Rezept: Lavendelhonig“`, await hears(p, 'Neues Rezept: Lavendelhonig', 20000), J(await p.page.evaluate(() => window.__said)));
  await Promise.all([A, B].map((p) => shot(p, `neues-rezept-${p.tag}`)));
  const LONG = 'Neue Rezepte: Glimmerbarren, Glimmerspitzhacke und Glimmeraxt';
  for (const [size, box] of Object.entries(SIZES)) {
    await resize(B, box);
    await dbg(B, (d, text) => d.hud.setStatus(text, null, 4000), LONG); await sleep(300);
    t.check(`die längste Meldung passt ins Bild · ${size}`, await shows(B, STATUS, LONG) && await fits(B, STATUS));
    await shot(B, `neue-rezepte-${size}`);
  }
  await B.page.setViewportSize(SIZES.tablet); await sleep(400);
  await dbg(B, (d) => d.act('craft'));
  const r = await recipe(B, HONEY);
  t.check('B · das Rezept ist offen, obwohl A den Auftrag abgeschlossen hat', !r.off && !r.row.includes('fehlt') && r.sel.includes('36 Energie'), J(r));
  await tap(B, `${CRAFT} [data-act="make"]`);
  await settled(B);
  t.check('B · hat Lavendelhonig gemacht', (await items(B))['item.food.lavender_honey'] === 1 && (await items(B))['item.crop.lavender'] === 2);
  await close(B);
  await visit(B, 'anselm');
  await formats(B, 'geschenke', SHOP);
  await tap(B, `${SHOP} [data-key="village.gift:item.crop.lavender"]`);
  await settled(B);
  t.check('B · Anselm dankt für das zweite Lieblingsgeschenk', await shows(B, `${SHOP} [data-talk="anselm"]`, 'Die Bienen haben euch schon am Duft erkannt.'), await plain(B, `${SHOP} [data-id="talk"]`));
  const before = await dbg(B, (d) => d.coins());
  await tap(B, `${SHOP} [data-key="sell"]`);
  await tap(B, `${SHOP} [data-key="shop.sell:item.crop.chamomile"]`);
  await shot(B, 'ankauf-tablet');
  await tap(B, `${SHOP} [data-act="trade"]`);
  await settled(B);
  t.check('B · Anselm kauft Kamille', await dbg(B, (d) => d.coins()) > before && (await items(B))['item.crop.chamomile'] === 1);
  await close(B);
});

// ---------- H1, H5 und H6: Versandkiste und Schmiede ----------
const BOX = [-13, 20, -30], FORGE = [-15, 20, -33], STAFF = 'item.weapon.staff';
await part('kiste', () => {
  const s = start(), ids = open(s).ids;
  put(s, [[BOX, 'block.crate'], [FORGE, 'block.forge']]);
  Object.assign(s.actors[ids[0]], { pos: [-13.5, 20, -32.5] });
  Object.assign(s.actors[ids[1]], { pos: [-13.5, 20, -33.6] });
  ids.forEach((id) => Object.assign(s.records.inventory[id].items, { [STAFF]: 1, 'item.food.sunflower_bread': 1, 'block.ore_glimmer': 2 }));
  s.records.shipping = { main: { items: { [STAFF]: 2 } } };
  return s;
}, async (A, B) => {
  for (const p of [A, B]) {
    await aim(p, BOX);
    if (!await until(p, (d) => d.use()?.panel === 'crate')) throw new Error('Kiste nicht im Fadenkreuz');
    await dbg(p, (d) => d.act('use'));
    const list = await plain(p, `${CRATE} [data-id="sell"]`), box = await plain(p, `${CRATE} [data-id="crate"]`);
    t.check(`${p.tag} · der Wanderstab steht nicht unter dem Verkäuflichen, Sonnenblumenbrot zu 120`, !list.includes('Wanderstab') && /Sonnenblumenbrot 1 Stück · je 120 Münzen/.test(list), list);
    t.check(`${p.tag} · in der Kiste: „unverkäuflich, nehmt es zurück“`, box.includes('unverkäuflich, nehmt es zurück'), box);
    await tap(p, `${CRATE} [data-act="item"][data-area="crate"][data-item="${STAFF}"]`);
    await shot(p, `kiste-${p.tag}`);
    if (p.tablet) await formats(p, 'kiste', CRATE);
    await tap(p, `${CRATE} [data-act="take"]`);
    await settled(p);
    t.check(`${p.tag} · nimmt einen Stab zurück`, (await items(p))[STAFF] === 2);
    await close(p);
    await aim(p, FORGE);
    if (!await until(p, (d) => d.use()?.panel === 'craft')) throw new Error('Schmiede nicht im Fadenkreuz');
    await dbg(p, (d) => d.act('use'));
    const bar = await recipe(p, 'recipe.ingot.glimmer');
    t.check(`${p.tag} · Glimmerbarren: „Bauplan fehlt“ und wann er kommt`, bar.row.includes('Bauplan fehlt') && bar.sel.includes('Brannik zeigt es euch, wenn der Steinwächter befreit ist.') && bar.off, J(bar));
    const can = await recipe(p, 'recipe.tool.can.glimmer');
    t.check(`${p.tag} · Glimmerkanne: Rosweths Geschichte steht dabei`, can.sel.includes('„Mutige Ringelblumen“') && can.off, J(can));
    await shot(p, `schmiede-${p.tag}`);
    if (p.tablet) await formats(p, 'schmiede', CRAFT);
    await close(p);
  }
});

fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${J({ ...metrics, zeilen: t.lines }, null, 1)}\n`);
const failed = t.done(logs);
await closeAll(browser);
console.log(run.dir);
process.exit(failed ? 1 : 0);
