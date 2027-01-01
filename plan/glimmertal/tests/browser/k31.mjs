// k31.mjs — Glimmertal, Korrekturen G3, W3 und G18 in einer echten Partie zu zweit (A Computer und Gastgeberin, B Tablet und Gast).
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8131 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k31.mjs [lesen] [orte] [alt]
//
// lesen: beide lesen am Spiegelsee zwei Steine, in der Reihenfolge der Geschichte; Meldung, Tagebuch „Inschriften“ und „Verlauf“ in vier Formaten
// orte: je ein Stein in Kammgebirge, Dämmermoor, Ballonwiese und Himmelsinseln im Bild
// alt: Musterwelt tal-mitte-1.1 nach der Umstellung: Steine stehen auf beiden Geräten, eigene Blöcke bleiben, eine Figur im Stein kommt frei
import fs from 'node:fs';
import path from 'node:path';
import { PLAN, answerFigure, assertServer, closeAll, devApp, launch, mod, openContext, runDir, sleep, tally } from '../lib.mjs';
import { WIN, connect, dbg, loaded, sameLive, stateIs, until, way } from './1i-licht-mess.mjs';
import { face } from './2i-hof-hilfen.mjs';
import { closeJournal, journal, node, openJournal, statusText } from './6i-hilfen.mjs';
import { useOn } from './7q-hilfen.mjs';
import { playedWorld } from '../szenen/welt.mjs';

const { encodeWorld, decodeWorld } = await import(mod('glimmer/save/codec.js'));
const { LORE } = await import(mod('glimmer/content/lore.js'));
await assertServer();
const only = process.argv.slice(2);
const run = runDir('k31', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally(), J = JSON.stringify, logs = [], NAMES = { 1: 'Lena', 2: 'Tom' };
const browser = await launch();
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 76 });
const both = (A, B, fn) => Promise.all([A, B].map(fn));
const FORMS = { computer: [1280, 800], tablet: [1180, 820], hoch: [390, 844], quer: [844, 390] };

async function part(name, build, fn) {
  if (only.length && !only.includes(name.split(' ')[0])) return;
  t.note(`--- ${name}`);
  const pair = [];
  try {
    const world = build();
    for (const [i, size] of [{ width: 1280, height: 800 }, { width: 1180, height: 820, hasTouch: true }].entries()) {
      const p = await openContext(browser, { ...size, tag: `${'AB'[i]}: ` });
      p.tag = 'AB'[i];
      p.page.setDefaultTimeout(12000);
      pair.push(p);
      await devApp(p.page);
      await stateIs(p, 'menu');
    }
    const [A, B] = pair;
    await A.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: 'k31.world', mimeType: 'application/json', buffer: Buffer.from(encodeWorld(world)) });
    await A.page.locator(`${WIN} .glim-world [data-act="open-world"]`).first().click();
    await answerFigure(A.page).catch(() => {});
    await B.page.click(way('join'));
    if (!(await connect(A, B)).ok) throw new Error('keine gemeinsame Partie');
    await loaded(A); await loaded(B);
    await fn(A, B);
    t.check(`${name}: beide Welten sind danach gleich`, !!await sameLive(A, B));
  } catch (err) {
    t.check(`${name}: ohne Abbruch`, false, err.stack);
    for (const p of pair) await shot(p, `abbruch-${name}-${p.tag}`).catch(() => {});
  }
  for (const p of pair) { logs.push(...p.logs); await p.close(); }
}
/** Beide neben je einen Stein stellen, Blick folgt später. */
const at = (s, spots) => { Object.values(s.actors).sort((a, b) => a.slot - b.slot).forEach((a, i) => { a.pos = [spots[i][0] + 0.5, spots[i][1], spots[i][2] + 0.5]; }); return s; };
const block = (p, pos) => dbg(p, (d, c) => d.block(...c), pos);
const rows = (p) => node(p, `${journal} [data-view="lore"] li`).evaluateAll((li) => li.map((e) => [e.dataset.id.slice(-2), e.dataset.read, e.innerText.replace(/\s+/g, ' ')]));
/** Dieselbe Seite des Tagebuchs in allen vier Formaten, ohne waagrechtes Rollen. */
async function four(A, B, name, page, prepare = () => {}) {
  for (const [format, [width, height]] of Object.entries(FORMS)) {
    const p = format === 'computer' ? A : B, was = p.page.viewportSize();
    await p.page.setViewportSize({ width, height }); await sleep(500);
    const turn = node(p, '.glim-turn [data-act="sideways"]');      // „Bitte hochkant“ (B15): trotzdem weiter
    if (await turn.isVisible()) await turn.click();
    await openJournal(p, page); await prepare(p); await sleep(300);
    t.check(`${name} ${format}: passt in die Breite`, await node(p, `${journal} .glim-journal-body`).evaluate((e) => e.scrollWidth <= e.clientWidth + 1));
    await shot(p, `${name}-${format}`);
    await closeJournal(p);
    await p.page.setViewportSize(was); await sleep(300);
  }
}

const EAST = [10, 21, 57], WEST = [-10, 21, 57];
await part('lesen', () => at(playedWorld('daemmermoor', 'gabe', { day: 6, hour: 10, names: NAMES }), [[8, 20, 57], [-8, 20, 57]]), async (A, B) => {
  t.check('W3 · beide Steine stehen auf beiden Geräten', (await both(A, B, async (p) => [await block(p, EAST), await block(p, WEST)])).every((v) => v.every((id) => id === 'block.inscription')));
  await useOn(A, EAST, 'lore.read');
  await until(A, (d) => d.records().lore?.['inschrift.01'], null, 5000);
  t.check('W3 · der erste Stein erzählt die erste Inschrift', await statusText(A) === `${LORE[0].title}: „${LORE[0].text}“`, await statusText(A));
  await shot(A, 'stein-gelesen');
  await until(B, (d) => d.records().lore?.['inschrift.01'], null, 5000);
  await useOn(B, WEST, 'lore.read');
  await until(B, (d) => d.records().lore?.['inschrift.02'], null, 5000);
  t.check('W3 · der zweite die zweite, die Meldung passt dazu', await statusText(B) === `${LORE[1].title}: „${LORE[1].text}“`, await statusText(B));
  await until(A, (d) => d.records().lore?.['inschrift.02'], null, 5000);
  await face(A, [EAST[0] + 0.5, EAST[1] + 0.9, EAST[2] + 0.5]);
  const again = await until(A, (d) => (d.use()?.kind === 'lore.read' ? d.use() : null), null, 4000);
  t.check('W3 · der erste Stein behält seine Inschrift', again?.what === LORE[0].title && again.lore.read, J(again));
  const lore = await both(A, B, (p) => dbg(p, (d) => d.records().lore));
  t.check('W3 · mit Stelle vermerkt, auf beiden Geräten gleich', J(lore[0]) === J(lore[1]) && lore[0]['inschrift.01'].pos.join() === EAST.join() && lore[0]['inschrift.02'].pos.join() === WEST.join(), J(lore[0]));
  await openJournal(A, 'lore');
  const list = await rows(A);
  t.check('G3 · vier Inschriften kamen mit den Kapiteln, zwei von Steinen', list.filter(([, r]) => r === 'true').map(([id]) => id).join() === '01,02,03,07,08,10', J(list.map((r) => r.slice(0, 2))));
  t.check('G3 · dort steht das Kapitel', /Erfahren im Kapitel „Das flüsternde Holz“/.test(list[2][2]) && /Gelesen von dir, Tag 6/.test(list[0][2]) && /Gelesen von Tom, Tag 6/.test(list[1][2]), list[2][2]);
  t.check('W3 · die Lücken sagen, wo es Steine gibt', /Noch nicht gefunden\. Es gibt Steine am See, im Berg, im Moor und über den Wolken\./.test(list[3][2]) && /Davon erzählt euch eure Geschichte/.test(list[13][2]), `${list[3][2]} · ${list[13][2]}`);
  await closeJournal(A);
  await four(A, B, 'inschriften', 'lore');
  await openJournal(A, 'history');
  for (const s of await node(A, `${journal} details:not([open]) summary`).all()) await s.click().catch(() => {});
  const told = await node(A, `${journal} .glim-journal-memory p`).allInnerTexts();
  t.check('G18 · der Verlauf erzählt nach, Gabe und Ausprobieren fehlen', told.includes('Mit zehn Planken wurde die alte Brücke wieder begehbar.') && !told.some((x) => /^(Trefft|Bringt|Nehmt|Eine von euch)/.test(x)), J(told));
  await closeJournal(A);
  await four(A, B, 'verlauf', 'history', async (p) => { const s = node(p, `${journal} [data-key="history-altwald"]`); if (!await s.evaluate((e) => e.parentElement.open)) await s.click(); await s.evaluate((e) => { const box = e.closest('.glim-journal-body'); box.scrollTop += e.getBoundingClientRect().top - box.getBoundingClientRect().top; }); });
});

for (const [name, spots, stones] of [['orte eins', [[20, 20, 41], [-29, 20, 31]], [[20, 21, 38], [-31, 21, 29]]], ['orte zwei', [[24, 20, -21], [44, 47, -37]], [[22, 21, -25], [41, 47, -40]]],
  ['orte drei', [[31, 13, 55], [-22, 20, 31]], [[33, 14, 57], [-20, 21, 33]]], ['orte vier', [[-35, 20, 28], [60, 53, -50]], [[-35, 21, 25], [60, 54, -52]]], ['orte fuenf', [[48, 47, -37], [44, 47, -40]], [[49, 48, -34], [41, 47, -40]]]]) {
  await part(name, () => at(playedWorld('finale', 'abspann', { day: 6, hour: 12, names: NAMES }), spots), async (A, B) => {
    for (const [i, p] of [A, B].entries()) {
      const stone = stones[i];
      t.check(`W3 · ${stone}: Stein steht`, await block(p, stone) === 'block.inscription' && await block(p, [stone[0], stone[1] - 1, stone[2]]) === 'block.former_stone');
      await face(p, [stone[0] + 0.5, stone[1] + 0.3, stone[2] + 0.5]);
      await sleep(900);
      await shot(p, `stein-${stone.join('_')}`);
    }
  });
}

await part('alt', () => {
  const s = decodeWorld(fs.readFileSync(path.join(PLAN, 'tests/fixtures/saves/tal-mitte-1.1.glimmertal.world'), 'utf8'), { validate: (cp) => cp });
  const [a, b] = Object.values(s.actors).sort((x, y) => x.slot - y.slot);
  a.pos = [EAST[0] + 0.5, 20, EAST[2] + 0.5]; b.pos = [-7.5, 20, 57.5];
  return s;
}, async (A, B) => {
  t.check('W3 · wo A beim Sichern stand, ist frei, auf beiden Geräten', (await both(A, B, async (p) => [await block(p, EAST), await block(p, [10, 20, 57])])).every((v) => v.join() === 'block.air,block.air'));
  t.check('W3 · der Stein im Westen steht auch in der alten Welt', (await both(A, B, (p) => block(p, WEST))).every((id) => id === 'block.inscription'));
  const from = await dbg(A, (d) => d.me().pos);
  await A.page.keyboard.down('KeyW'); await sleep(600); await A.page.keyboard.up('KeyW');
  const to = await dbg(A, (d) => d.me().pos);
  t.check('W3 · A kann gehen', Math.hypot(to[0] - from[0], to[2] - from[2]) > 0.4, `${from} → ${to}`);
  await useOn(B, WEST, 'lore.read');
  t.check('W3 · und erzählt die nächste, die noch fehlt', !!await until(A, (d, pos) => Object.values(d.records().lore ?? {}).some((e) => e.pos?.join() === pos), WEST.join(), 5000), J(await dbg(A, (d) => d.records().lore)));
  await shot(B, 'alt-gelesen');
});

const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), t.lines.join('\n').replaceAll(process.env.HOME, '~') + '\n');
await closeAll(browser);
console.log(run.dir);
process.exit(failed ? 1 : 0);
