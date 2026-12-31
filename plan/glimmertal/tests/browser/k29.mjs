// k29.mjs — Glimmertal, Korrekturen G6, G5 und H2 in einer echten Partie zu zweit (A Computer und Gastgeberin, B Tablet und Gast).
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8129 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k29.mjs [prolog] [abend] [probe] [nacht] [stoff] [flicken] [karte]
//
// prolog: das Wrack liegt am Landeplatz, mit Hacke und Saat vom Schritt saat ins Dorf, dann ist es fort
// abend: am Hofweg lehnt „Benutzen“ vor 18 Uhr ab und nennt die Uhrzeit, danach geben beide den Glimmerfaden frei
// probe: die Schrittanzeige nennt die Bedienung der neuen Gabe, A setzt mit dem Formstab einen Boden
// nacht: Lichtsaat pflanzen, der Schritt wartet auf den Morgen
// stoff: Hedda kündigt den Stoff an, die Kapitelkarte und die Ablehnung nennen Fabius
// flicken: 1 + 1 Stoff in getrennten Taschen genügen
// karte: Heddas Auftrag zählt beide Taschen
import fs from 'node:fs';
import path from 'node:path';
import { answerFigure, assertServer, closeAll, devApp, launch, mod, openContext, runDir, sleep, tally } from '../lib.mjs';
import { WIN, connect, dbg, loaded, sameLive, stateIs, until, way } from './1i-licht-mess.mjs';
import { face } from './2i-hof-hilfen.mjs';
import { agreeHere, chooseGift, closeJournal, confirmed, node, openJournal, statusText } from './6i-hilfen.mjs';
import { anchorCell, canvas, center, clockTo, go, hold, step, useOn } from './7q-hilfen.mjs';
import { say, talkTo, toMeadow, village } from './dorf-hilfen.mjs';
import { open, playedWorld } from '../szenen/welt.mjs';

const { encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { tickAt } = await import(mod('glimmer/sim/clock.js'));
const { BALLOON } = await import(mod('glimmer/content/people/lines.js'));
await assertServer();
const only = process.argv.slice(2);
const run = runDir('k29', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally(), J = JSON.stringify, logs = [], metrics = {}, NAMES = { 1: 'Lena', 2: 'Tom' }, CLOTH = 'item.cloth', PLANK = 'block.plank';
const browser = await launch();
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 76 });
const clock = (A, B, day, hour, min = 0) => { const tick = tickAt(day, hour, min); return dbg(A, (d, tick) => d.setClock(tick), tick).then(() => until(B, (d, tick) => d.tick() >= tick, tick)); };
const closeVillage = async (p) => { await node(p, `${village} [data-act="close"]`).click(); await node(p, village).waitFor({ state: 'hidden' }); };
const phone = async (p, size, fn) => { const was = p.page.viewportSize(); await p.page.setViewportSize(size); await sleep(500);
  const turn = node(p, '.glim-turn [data-act="sideways"]');      // „Bitte hochkant“ (B15): trotzdem weiter
  if (await turn.isVisible()) await turn.click();
  await fn(); await p.page.setViewportSize(was); await sleep(400); };

async function part(name, build, fn) {
  if (only.length && !only.includes(name.split(' ')[0])) return;
  t.note(`--- ${name}`);
  const t0 = Date.now(), pair = [];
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
    await A.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: 'k29.world', mimeType: 'application/json', buffer: Buffer.from(encodeWorld(world)) });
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

const near = (s, placeId, anchorId, ds = [[1, 1], [2, 1]]) => { const w = open(s), [x, y, z] = w.anchor(placeId, anchorId); w.ids.forEach((id, i) => { s.actors[id].pos = [x + ds[i][0] + 0.5, y, z + ds[i][1] + 0.5]; }); return w; };
const shown = (p) => p.page.evaluate((w) => { const el = document.querySelector(`${w} [data-glim-step]`), r = el?.querySelector('[data-glim-ready]'); return el ? { step: el.dataset.step, text: el.querySelector('.glim-hud-step-text')?.textContent ?? '', tip: r && !r.hidden && r.dataset.ready === 'tip' ? r.textContent : '' } : null; }, WIN);
const refused = async (p, want) => { for (let i = 0; i < 80; i++) { if ((await statusText(p)) === want) return true; await sleep(50); } return false; };
const FORMS = { computer: [1280, 800], tablet: [1180, 820], hoch: [390, 844], quer: [844, 390] };
/** Dieselbe Ansicht in allen vier Formaten. */
const four = async (A, B, name, open, close) => {
  for (const [format, [width, height]] of Object.entries(FORMS)) {
    const p = format === 'computer' ? A : B;
    await phone(p, { width, height }, async () => { await open(p); await sleep(500); await shot(p, `${name}-${format}`); await close(p); });
  }
};
const both = (A, B, fn) => Promise.all([A, B].map(fn));

// ---------- G6 ----------
await part('prolog', () => { const s = playedWorld('prolog', 'bruchlandung', { day: 1, hour: 10, names: NAMES }); near(s, 'weidenhang', 'spawn.1', [[0, 0], [2, 0]]); return s; }, async (A, B) => {
  const spawn = await anchorCell(A, 'weidenhang', 'spawn.1');
  const wreck = [spawn[0] + 5.9, spawn[1] + 1, spawn[2] + 3.9];
  for (const p of [A, B]) { await face(p, wreck); await sleep(700); }
  await both(A, B, (p) => shot(p, `wrack-${p.tag}`));
  t.check('G6 · der erste Schritt nach der Landung ist die Saat', (await shown(A))?.step === 'saat' && /ersten Möhren/.test((await shown(B))?.text ?? ''), J(await shown(A)));
  const cell = await toMeadow(B);
  await hold(B, 'item.tool.hoe.wood');
  await useOn(B, cell, 'farm.till');
  t.check('G6 · Hacken allein genügt nicht', (await dbg(A, (d) => d.step().id)) === 'saat');
  await hold(B, 'item.seed.carrot');
  await useOn(B, cell, 'farm.sow');
  await step([A, B], 'prolog', 'ankunft');
  t.check('G6 · die erste Saat schickt beide ins Dorf, eine genügt', true);
  for (const p of [A, B]) await face(p, wreck);
  await sleep(700);
  await shot(A, 'wrack-fort');
});

await part('abend', () => { const s = playedWorld('prolog', 'ankunft', { day: 1, hour: 17, names: NAMES }); near(s, 'weidenhang', 'path.start', [[0, 1], [1, 1]]); return s; }, async (A, B) => {
  const vote = () => dbg(A, (d) => d.request('story.agree', { chapterId: 'prolog', stepId: 'glimmerfaden', purpose: 'step' }));
  t.check('G6 · der Glimmstein flackert, die Karte nennt 18 Uhr', /ab 18 Uhr/.test((await shown(A))?.text ?? ''), J(await shown(A)));
  await agreeHere(A).then(() => t.check('G6 · vor 18 Uhr lehnt „Benutzen“ ab', false), (err) => t.check('G6 · vor 18 Uhr lehnt „Benutzen“ ab', /locked/.test(err.message), err.message.slice(0, 300)));
  await vote();
  t.check('G6 · die Ablehnung nennt die Uhrzeit', await refused(A, 'Noch ist es hell. Ab 18 Uhr geht es hier weiter.'), await statusText(A));
  await shot(A, 'abend-zu-frueh');
  await clock(A, B, 1, 18);
  for (const p of [A, B]) await agreeHere(p);
  await step([A, B], 'prolog', 'frei');
  t.check('G6 · ab 18 Uhr bekommen beide den Glimmerfaden', (await both(A, B, (p) => dbg(p, (d) => !!d.records().ability.thread))).every(Boolean));
});

// ---------- G5 ----------
/** Rechtsklick in die Zelle über dem Boden. */
const placeOn = async (p, cell) => { await face(p, [cell[0] + 0.5, cell[1] + 0.99, cell[2] + 0.5]); if (!await until(p, (d, c) => d.target()?.hit?.join() === c.join(), cell, 6000)) throw new Error(`Boden ${cell} nicht im Blick: ${J(await dbg(p, (d) => d.target()))}`); };
await part('probe', () => { const s = playedWorld('altwald', 'gabe', { day: 2, hour: 10, names: NAMES }); near(s, 'weidenhang', 'path.start'); return s; }, async (A, B) => {
  const seen = await both(A, B, shown);
  t.check('G5 · die Schrittanzeige nennt den Wunsch und die Bedienung der Gabe, auf beiden Geräten', seen.every((s) => s?.step === 'probe' && /zwei Stühle/.test(s.text) && /^Im Tagebuch unter Gaben benutzen/.test(s.tip)), J(seen));
  await four(A, B, 'probe', () => {}, () => {});
  const cell = await toMeadow(A);
  await hold(A, PLANK);
  await chooseGift(A, 'formstab');
  await placeOn(A, cell);
  await canvas(A).click({ button: 'right' });
  await sleep(500);
  await placeOn(A, cell);
  await confirmed(A, () => canvas(A).click({ button: 'right' }));
  await step([A, B], 'altwald', 'heimkehr');
  // step() wartet auf den Kapitelstand, die Schrittanzeige folgt mit dem nächsten Bild
  let after = [];
  for (const end = Date.now() + 5000; Date.now() < end && !(after.length && after.every((x) => x?.step === 'heimkehr')); await sleep(100)) after = await both(A, B, shown);
  t.check('G5 · eine Fläche mit dem Formstab genügt, danach wartet Jorin', after.every((x) => x?.step === 'heimkehr' && !x.tip), J(after));
});

await part('nacht', () => { const s = playedWorld('daemmermoor', 'gabe', { day: 6, hour: 20, names: NAMES }); near(s, 'weidenhang', 'path.start'); return s; }, async (A, B) => {
  const cell = await toMeadow(A);
  await chooseGift(A, 'lichtsaat');
  await placeOn(A, cell);
  await confirmed(A, () => canvas(A).click({ button: 'right' }));
  await step([A, B], 'daemmermoor', 'nacht');
  await sleep(500);
  await shot(A, 'nacht-lichtsaat');
  t.check('G5 · die Lichtsaat braucht eine Nacht', /Lichtsaat braucht eine Nacht/.test((await shown(B))?.text ?? '') && (await dbg(B, (d) => d.records().story.daemmermoor.day)) === 6, J(await shown(B)));
  await dbg(A, (d) => d.request('story.peaceful', { enabled: true })); await sleep(700);
  t.check('G5 · am selben Abend geht es nicht weiter', (await dbg(B, (d) => d.step().id)) === 'nacht');
  await clockTo([A, B], A, 7, 6);
  await dbg(A, (d) => d.request('story.peaceful', { enabled: true }));
  await step([A, B], 'daemmermoor', 'heimkehr');
  t.check('G5 · am Morgen danach wartet Mira', true);
});

// ---------- H2 ----------
const bags = (s, w, a, b) => [a, b].forEach((items, i) => { const inv = s.records.inventory[w.ids[i]]; for (const id of [CLOTH, PLANK]) delete inv.items[id]; Object.assign(inv.items, items); });
await part('stoff', () => { const s = playedWorld('finale', 'start', { day: 5, hour: 9, names: NAMES }), w = near(s, 'lindhain', 'work.hedda', [[0, 3], [1, 4]]); bags(s, w, { [PLANK]: 3 }, { [CLOTH]: 1, [PLANK]: 3 }); return s; }, async (A, B) => {
  const said = await say(A, 'hedda');
  t.check('H2 · Hedda kündigt den fehlenden Stoff an und nennt Fabius', said === BALLOON.hedda[1], said);
  await talkTo(B, 'hedda'); await sleep(400); await shot(B, 'hedda-stoff'); await closeVillage(B);
  t.check('H2 · die Kapitelkarte nennt die Quelle', (await both(A, B, shown)).every((s) => /Stoff hat Fabius am 3., 8. und 12. Tag/.test(s?.text ?? '')), J(await shown(A)));
  const basket = center(await anchorCell(A, 'himmelsinseln', 'korb-tal'));
  await go(A, basket, { near: 2.5 });
  await dbg(A, (d) => d.request('story.agree', { chapterId: 'finale', stepId: 'ballon', purpose: 'step' }));
  t.check('H2 · die Ablehnung nennt, was fehlt und wann Fabius kommt', await refused(A, 'Euch fehlt noch 1 Stoff. Fabius ist wieder am 8. da.'), await statusText(A));
  await shot(A, 'stoff-fehlt');
  await openJournal(A, 'chapter'); await shot(A, 'stoff-tagebuch'); await closeJournal(A);
});

await part('flicken', () => { const s = playedWorld('finale', 'start', { day: 9, hour: 9, names: NAMES }), w = near(s, 'himmelsinseln', 'story-stein'); bags(s, w, { [CLOTH]: 1, [PLANK]: 3 }, { [CLOTH]: 1, [PLANK]: 3 }); return s; }, async (A, B) => {
  const basket = await anchorCell(A, 'himmelsinseln', 'korb-tal');
  await go(A, center(basket), { near: 2.6 });
  await go(B, center(basket), { near: 3.2 });
  for (const p of [A, B]) await agreeHere(p);
  await step([A, B], 'finale', 'aufstieg');
  const left = await both(A, B, (p) => dbg(p, (d) => [d.items()['item.cloth'] ?? 0, d.items()['block.plank'] ?? 0]));
  t.check('H2 · 1 + 1 Stoff in getrennten Taschen flicken den Ballon', J(left) === '[[0,0],[0,0]]', J(left));
  await shot(B, 'geflickt');
});

await part('karte', () => { const s = playedWorld('prolog', 'saat', { day: 2, hour: 9, names: NAMES }), w = near(s, 'lindhain', 'work.hedda', [[0, 3], [1, 4]]); bags(s, w, { [PLANK]: 3 }, { [PLANK]: 1 }); s.records.villageQuest = { hedda: { stage: 'accepted', day: 2 } }; return s; }, async (A, B) => {
  const card = `${village} [data-id="quest"]`;
  await talkTo(A, 'hedda');
  const text = await node(A, card).innerText();
  t.check('H2 · die Auftragskarte zählt beide Taschen', /Benötigt \S*[Pp]lanke\S* ×4 · ihr habt zusammen 4/.test(text), text);
  await closeVillage(A);
  await four(A, B, 'auftrag', (p) => talkTo(p, 'hedda'), closeVillage);
  await talkTo(A, 'hedda');
  await confirmed(A, () => node(A, `${village} [data-key="village.quest.complete:"]`).click());
  const left = await both(A, B, (p) => until(p, (d) => ((d.items()['block.plank'] ?? 0) === 0 ? 'leer' : null), null, 5000));
  t.check('H2 · Abgeben nimmt drei Planken von A und eine von B', J(left) === '["leer","leer"]', J(left));
  await closeVillage(A);
});

const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), J(metrics, null, 2) + '\n');
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), t.lines.join('\n').replaceAll(process.env.HOME, '~') + '\n');
await closeAll(browser);
console.log(run.dir);
process.exit(failed ? 1 : 0);
