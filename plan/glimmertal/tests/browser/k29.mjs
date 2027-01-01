// k29.mjs — Glimmertal, Korrekturen G6, G5 und H2 in einer echten Partie zu zweit (A Computer und Gastgeberin, B Tablet und Gast).
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8129 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k29.mjs [prolog] [abend] [probe] [loch] [boden] [teich] [nacht] [stoff] [flicken] [karte]
//
// prolog: das Wrack liegt am Landeplatz, mit Hacke und Saat vom Schritt saat ins Dorf, dann ist es fort
// abend: am Hofweg lehnt „Benutzen“ vor 18 Uhr ab und nennt die Uhrzeit, danach geben beide den Glimmerfaden frei
// probe: die Schrittanzeige nennt die Bedienung der neuen Gabe, A setzt mit dem Formstab einen Boden
// loch: am Spiegelsee dem Text folgen, A mit Maus und Tasten, B hochkant mit den Flächen: neben dem Beet graben, Quelle hinein, das Beet bleibt trocken
// boden: die Quelle auf dem Boden flutet das Beet. Auf beiden Geräten steht, wie man sie fortnimmt, bis B sie hochkant mit „Abbauen“ fortnimmt
// teich: ein Teich 7 × 7 mit Quelle bleibt ohne Hinweis. Eine Quelle, die beim Laden schon auf dem Hof steht, auch, neu gesetzt meldet sie sich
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
import { anchorCell, canvas, center, clockTo, go, hold, standNear, step, useOn } from './7q-hilfen.mjs';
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

/** Ein besätes Beet nahe am Hofweg, rundum ebene Wiese, und zwei Zellen daneben. Hacken und Säen nach den Regeln, wie deed. */
async function bedside(A) {
  const home = await anchorCell(A, 'weidenhang', 'path.start');
  const bed = await dbg(A, (d, [x, y, z]) => {
    const free = (i, k) => d.block(x + i, y - 1, z + k) === 'block.grass' && d.block(x + i, y, z + k) === 'block.air' && d.block(x + i, y + 1, z + k) === 'block.air';
    const flat = (i, k) => { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (!free(i + a, k + b)) return false; return true; };
    for (let r = 3; r <= 16; r++) for (let i = -r; i <= r; i++) for (let k = -r; k <= r; k++) if (Math.max(Math.abs(i), Math.abs(k)) === r && flat(i, k)) return [x + i, y - 1, z + k];
    return null;
  }, home);
  if (!bed) throw new Error('keine ebene Wiese für ein Beet');
  await go(A, [bed[0] + 0.5, bed[1] + 1, bed[2] + 2.5]);
  for (const [kind, more] of [['farm.till', {}], ['farm.sow', { itemId: 'item.seed.carrot' }]]) await confirmed(A, () => dbg(A, (d, [k, x]) => d.request(k, x), [kind, { pos: bed, ...more }]));
  const [x, y, z] = bed;
  return { bed, sides: [[x + 1, y, z], [x - 1, y, z]] };
}
const key = (c) => c.join();
/** Wasser im Ruhestand: Zellen insgesamt, Stufe über dem Beet. */
const wetness = (p, [x, y, z]) => dbg(p, (d, [x, y, z]) => { d.settleWater(); return { cells: d.water().cells, bed: d.waterAt(x, y + 1, z), hash: d.water().hash }; }, [x, y, z]);
/** So stellen, dass die Zelle im Blick liegt, und auf den Punkt darin zielen. */
const sees = async (p, cell, at, want) => {
  for (const spot of await standNear(p, [cell[0], cell[1] + 1, cell[2]], { min: 1.4, max: 3 })) {
    if (!await go(p, spot).then(() => true, () => false)) continue;
    await face(p, at);
    if (await until(p, (d, [k, c]) => d.target()?.[k]?.join() === c, [want, key(cell)], 1500)) return;
  }
  throw new Error(`${cell} nicht im Blick: ${J(await dbg(p, (d) => d.target()))}`);
};
const mid = ([x, y, z], up) => [x + 0.5, y + up, z + 0.5];
const tap = (p, act) => node(p, `.glim-touch-btn[data-act="${act}"]`).tap();
const HOCH = { width: 390, height: 844 };
const warning = (p) => p.page.evaluate((w) => { const r = document.querySelector(`${w} [data-glim-ready]`), b = r?.getBoundingClientRect(), box = r?.closest('.glim-play')?.getBoundingClientRect();
  return r && b.height > 0 && r.dataset.ready === 'stuck' ? { text: r.textContent, fits: r.scrollHeight <= r.clientHeight + 1 && b.bottom <= (box?.bottom ?? innerHeight) && b.right <= innerWidth } : null; }, WIN);
const lake = () => { const s = playedWorld('spiegelsee', 'gabe', { day: 3, hour: 9, names: NAMES }); near(s, 'weidenhang', 'path.start');
  for (const id of Object.keys(s.actors)) Object.assign(s.records.inventory[id].items, { 'item.tool.hoe.wood': 1, 'item.seed.carrot': 3 }); return s; };

await part('loch', lake, async (A, B) => {
  const seen = await both(A, B, shown);
  t.check('G5 · am Spiegelsee steht der Wunsch da und als Bedienung zuerst das Loch neben dem Beet', seen.every((s) => /so nah ans Beet/.test(s?.text) && /^Grabt neben dem Beet ein Loch/.test(s?.tip)), J(seen));
  await four(A, B, 'loch-text', () => {}, () => {});
  const { bed, sides: [one, two] } = await bedside(A), dry = await wetness(A, bed);
  await hold(A, PLANK);
  await canvas(A).click();                                        // der erste Klick fängt nur die Maus
  await A.page.waitForFunction(() => !!document.pointerLockElement);
  await sees(A, one, mid(one, 0.99), 'hit');
  await confirmed(A, () => canvas(A).click());
  await chooseGift(A, 'wasserform');
  await sees(A, one, mid(one, 0.02), 'adjacent');
  await confirmed(A, () => canvas(A).click({ button: 'right' }));
  await step([A, B], 'spiegelsee', 'heimkehr');
  await sleep(600);
  await shot(A, 'loch-computer');
  const after = await wetness(B, bed);
  t.check('G5 · Computer: Die Quelle im Loch bleibt eine Zelle, das Beet bleibt trocken', after.cells === dry.cells + 1 && after.bed === 0, J({ dry, after }));
  await phone(B, HOCH, async () => {
    await sees(B, two, mid(two, 0.99), 'hit');
    await confirmed(B, () => tap(B, 'break'));
    await chooseGift(B, 'wasserform');
    await sees(B, two, mid(two, 0.02), 'adjacent');
    await confirmed(B, () => tap(B, 'place'));
    await sleep(600);
    await shot(B, 'loch-hoch');
  });
  const touch = await wetness(A, bed);
  t.check('G5 · Handy hochkant: Graben und Setzen gehen mit den Flächen, das Beet bleibt trocken', touch.cells === dry.cells + 2 && touch.bed === 0, J(touch));
  t.check('G5 · im Loch gibt es nichts fortzunehmen, also auch keinen Hinweis', (await both(A, B, warning)).every((w) => w === null));
  await clockTo([A, B], A, 4, 8);
  t.check('G5 · am Morgen nach einem Sonnentag ist die Saat ohne Kanne gewachsen', (await dbg(B, (d, k) => d.records().field[k]?.crop?.days, key(bed))) === 1, J(await dbg(B, (d) => [d.records().field, d.date()])));
});

await part('boden', lake, async (A, B) => {
  const { bed, sides: [one] } = await bedside(A), dry = await wetness(A, bed), spring = [one[0], one[1] + 1, one[2]];
  const crop = await dbg(A, (d, k) => d.records().field[k], key(bed));
  await chooseGift(A, 'wasserform');
  await placeOn(A, one);
  await confirmed(A, () => canvas(A).click({ button: 'right' }));
  await step([A, B], 'spiegelsee', 'heimkehr');
  const told = await both(A, B, async (p) => { for (let i = 0; i < 30; i++) { const w = await warning(p); if (w) return { ...w, said: await statusText(p) }; await sleep(100); } return null; });
  const flood = await wetness(B, bed);
  t.check('G5 · auf dem Boden flutet die Quelle das Beet', flood.bed > 0 && flood.cells > dry.cells + 30, J({ dry, flood }));
  t.check('G5 · beide lesen sofort, wie man sie fortnimmt', told.every((w) => /Eure Quelle läuft über/.test(w?.text) && w.said === w.text) && /Linksklick/.test(told[0]?.text) && /Fläche „Abbauen“/.test(told[1]?.text), J(told));
  await shot(A, 'boden-computer');
  await four(A, B, 'boden', () => {}, () => {});
  await sleep(8000);
  t.check('G5 · der Hinweis bleibt, solange die Quelle steht', (await both(A, B, warning)).every(Boolean));
  await phone(B, HOCH, async () => {
    const w = await warning(B);
    t.check('G5 · Handy hochkant: Der Hinweis ist ganz zu lesen', !!w?.fits, J(w));
    await chooseGift(B, 'wasserform');
    await sleep(400);
    const inHand = await warning(B);
    t.check('G5 · Handy hochkant: mit der Gabe in der Hand auch', !!inHand?.fits, J(inHand));
    await sees(B, spring, mid(spring, 0.5), 'hit');
    await shot(B, 'boden-hoch-gabe');
    await confirmed(B, () => tap(B, 'break'));
  });
  const after = await wetness(A, bed), kept = await dbg(B, (d, k) => d.records().field[k], key(bed));
  t.check('G5 · „Abbauen“ nimmt das Wasser ganz zurück, Beet und Saat sind wie vorher', after.hash === dry.hash && J(kept) === J(crop) && (await dbg(B, (d, c) => d.block(...c), bed)) === 'block.soil_sown', J({ dry, after, crop, kept }));
  await sleep(400);
  t.check('G5 · danach ist der Hinweis fort', (await both(A, B, warning)).every((w) => w === null));
  await shot(A, 'boden-danach');
});

/** Ebene Wiese am Hof ohne Beet: links eine alte Quelle auf dem Boden, rechts eine Mulde 7 × 7, beide Figuren dazwischen in Reichweite. */
let pool = null;
const pools = () => {
  const s = lake(), w = open(s), b = (...c) => w.world.getBlock(...c), { origin, place } = w.setting.places.find((p) => p.place.id === 'weidenhang');
  const flat = (x, z) => { for (let i = 0; i < 12; i++) for (let k = 0; k < 7; k++) if (b(x + i, 19, z + k) !== 'block.grass' || b(x + i, 20, z + k) !== 'block.air' || b(x + i, 21, z + k) !== 'block.air') return false; return true; };
  let at = null;
  for (let x = origin[0]; !at && x < origin[0] + place.size[0] - 12; x++) for (let z = origin[2]; !at && z < origin[2] + place.size[2] - 7; z++) if (flat(x, z)) at = [x, z];
  const [x, z] = at;
  pool = { old: [x + 1, 20, z + 3], middle: [x + 8, 19, z + 3] };
  for (let i = 5; i < 12; i++) for (let k = 0; k < 7; k++) s.blockEdits.push({ pos: [x + i, 19, z + k], blockId: 'block.air' });
  s.blockEdits.push({ pos: pool.old, blockId: 'block.water' });
  s.blockEdits.sort((p, q) => p.pos[1] - q.pos[1] || p.pos[2] - q.pos[2] || p.pos[0] - q.pos[0]);
  Object.keys(s.actors).forEach((id, i) => { s.actors[id].pos = [x + 4.5, 20, z + 2.5 + i * 2]; });
  return s;
};
await part('teich', pools, async (A, B) => {
  const spring = (pos, mode) => confirmed(A, () => dbg(A, (d, x) => d.request('gift.water', x), { pos, mode })).then(() => sleep(1500));
  const cells = () => dbg(B, (d) => { d.settleWater(); return d.water().cells; });
  const quiet = async () => (await both(A, B, async (p) => [await warning(p), /läuft über/.test(await statusText(p) ?? '')])).every(([w, said]) => w === null && !said);
  const flood = await cells();
  await sleep(1500);
  t.check('G5 · eine Quelle, die beim Laden schon auf dem Hof steht, mahnt nicht', await quiet());
  await spring(pool.old, 'stop');
  const dry = await cells();
  await spring(pool.middle, 'source');
  const pond = await cells();
  t.check('G5 · im Teich 7 × 7 stehen 49 Zellen, auf beiden Geräten kein Hinweis', flood > dry + 30 && pond === dry + 49 && await quiet(), J({ flood, dry, pond }));
  await shot(A, 'teich-computer');
  await spring(pool.old, 'source');
  t.check('G5 · neu auf den Boden gesetzt meldet sie sich auf beiden Geräten', (await both(A, B, warning)).every((w) => /läuft über/.test(w?.text)));
  await spring(pool.old, 'stop');
  t.check('G5 · ist sie fort, bleibt der Teich ohne Hinweis', (await both(A, B, warning)).every((w) => w === null) && await cells() === pond);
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
