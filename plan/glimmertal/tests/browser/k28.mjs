// k28.mjs — Glimmertal, Korrekturen G8, G4, G11 und G19 in einer echten Partie zu zweit (A Computer und Gastgeberin, B Tablet und Gast).
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8128 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k28.mjs [ole] [brannik] [fest] [jahr]
//
// ole: der ganze Spiegelsee aus Sicht von Ole, vor, während und nach dem Kapitel je ein anderer Satz; „Reden“ geht einmal am Tag, auf beiden Geräten
// brannik: ohne Erz „Ansprechen“, mit Erz „Geben · Glimmererz“, beide geben, ein Stück ist fort, danach kommt die Karte zum Kapitelende
// fest: Morgenkarte zwei Tage vorher und am Festtag, Dorfseite im Tagebuch, Hedda am Vorabend, der Markt von 11 bis 17 Uhr
// jahr: dasselbe Fest im ersten und im zweiten Jahr
import fs from 'node:fs';
import path from 'node:path';
import { answerFigure, assertServer, closeAll, devApp, launch, mod, openContext, runDir, sleep, tally } from '../lib.mjs';
import { WIN, connect, dbg, loaded, sameLive, stateIs, until, way } from './1i-licht-mess.mjs';
import { face } from './2i-hof-hilfen.mjs';
import { agreeHere, closeJournal, node, openJournal } from './6i-hilfen.mjs';
import { anchorCell, center, go, step } from './7q-hilfen.mjs';
import { calmDown } from './waechter-hilfen.mjs';
import { deed, say, talkTo, village, visit } from './dorf-hilfen.mjs';
import { open, playedWorld } from '../szenen/welt.mjs';

const { encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { tickAt, YEAR_DAYS } = await import(mod('glimmer/sim/clock.js'));
const { linesOf, FESTIVAL_EVE } = await import(mod('glimmer/content/people/lines.js'));
const { FESTIVALS, FESTIVALS_AFTER } = await import(mod('glimmer/content/people/index.js'));
await assertServer();
const only = process.argv.slice(2);
const run = runDir('k28', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally(), J = JSON.stringify, logs = [], metrics = {}, NAMES = { 1: 'Lena', 2: 'Tom' }, ORE = 'block.ore_glimmer';
const browser = await launch();
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 76 });
const hint = (p) => p.page.evaluate((w) => document.querySelector(`${w} [data-glim-hint]:not([hidden])`)?.dataset.text ?? '', WIN);
const hintIs = async (p, want) => { for (let i = 0; i < 80; i++) { if (await hint(p) === want) return true; await sleep(50); } return false; };
const clock = (A, B, day, hour, min = 0) => { const tick = tickAt(day, hour, min); return dbg(A, (d, tick) => d.setClock(tick), tick).then(() => until(B, (d, tick) => d.tick() >= tick, tick)); };
const clockAt = (s, day, hour, min = 0) => { s.clock.tick = tickAt(day, hour, min); for (const k of ['calendar', 'farmday', 'tradeday']) s.records[k] = { main: { day } }; };
const SUMMARY = '[data-glim-summary]';
/** Zeilen der Morgenkarte dieses Tages, danach ist sie zu. */
const morning = async (p, day, name = null) => {
  const card = p.page.locator(`${WIN} ${SUMMARY}[data-day="${day}"]`);
  await card.waitFor({ timeout: 20000 });
  const lines = await card.locator('[data-part="notes"] p').allTextContents();
  if (name) { await sleep(600); await shot(p, name); }
  await card.locator('[data-act="close"]').click();
  await card.waitFor({ state: 'detached' });
  return lines;
};
const talkButton = async (p) => { const b = node(p, `${village} [data-key="village.talk:"]`); return { text: (await b.textContent()).trim(), off: await b.isDisabled() }; };
const closeVillage = async (p) => { await node(p, `${village} [data-act="close"]`).click(); await node(p, village).waitFor({ state: 'hidden' }); };
const spoken = (p, id) => node(p, `${village} [data-talk="${id}"]`).innerText();
const phone = async (p, size, fn) => { const was = p.page.viewportSize(); await p.page.setViewportSize(size); await sleep(500);
  const turn = node(p, '.glim-turn [data-act="sideways"]');      // „Bitte hochkant“ (B15): trotzdem weiter
  if (await turn.isVisible()) await turn.click();
  await fn(); await p.page.setViewportSize(was); await sleep(400); };

/** Merkt sich den Text jeder Karte zum Kapitelende. Ohne Hinweise schließt lib.mjs sie sofort wieder. */
const collectCards = (p) => p.page.evaluate((w) => {
  window.__karten = [];
  new MutationObserver((list) => { for (const m of list) for (const n of m.addedNodes) if (n.dataset?.view === 'chapter') window.__karten.push(n.textContent); }).observe(document.querySelector(w), { childList: true, subtree: true });
}, WIN);
const cardsOf = (p) => until(p, () => (window.__karten.length ? window.__karten : null), null, 12000);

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
    await A.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: 'k28.world', mimeType: 'application/json', buffer: Buffer.from(encodeWorld(world)) });
    await A.page.locator(`${WIN} .glim-world [data-act="open-world"]`).first().click();
    await answerFigure(A.page);
    await B.page.click(way('join'));
    if (!(await connect(A, B)).ok) throw new Error('keine gemeinsame Partie');
    await loaded(A); await loaded(B);
    await Promise.all(pair.map(collectCards));
    await fn(A, B);
    t.check(`${name}: beide Welten sind danach gleich`, !!await sameLive(A, B));
  } catch (err) {
    t.check(`${name}: ohne Abbruch`, false, err.stack);
    for (const p of pair) await shot(p, `abbruch-${name}-${p.tag}`).catch(() => {});
  }
  metrics[`${name}Sekunden`] = Math.round((Date.now() - t0) / 1000);
  for (const p of pair) { logs.push(...p.logs); await p.close(); }
}

// ---------- G8 und G4 ----------
await part('ole', () => playedWorld('altwald', 'heimkehr', { day: 4, hour: 9, names: NAMES }), async (A, B) => {
  const pair = [A, B], ole = linesOf('ole');
  await talkTo(A, 'ole');
  t.check('G8 · beim Ansprechen steht Oles Gruß', (await spoken(A, 'ole')).includes(ole.hello), await spoken(A, 'ole'));
  await closeVillage(A);
  const before = await visit(pair, 'spiegelsee', 'auftakt');
  t.check('G4 · Ole schickt beide zum See, das Kapitel rückt vor', before === ole.story.before, before);
  t.check('G8 · B hört am selben Tag denselben Satz wie A', await say(B, 'ole') === before);
  for (const p of pair) {
    await talkTo(p, 'ole');
    const b = await talkButton(p);
    t.check(`G8 · ${p.tag}: Der Knopf sagt, dass heute schon geredet ist`, b.off && b.text === 'Heute schon geredet', J(b));
    t.check(`G8 · ${p.tag}: Oles Satz steht noch da`, (await spoken(p, 'ole')).includes(before));
    await shot(p, `ole-geredet-${p.tag}`);
    await closeVillage(p);
  }
  await phone(B, { width: 390, height: 844 }, async () => { await talkTo(B, 'ole'); await shot(B, 'ole-geredet-hoch'); await closeVillage(B); });
  // während des Kapitels, am nächsten Tag
  await clock(A, B, 5, 9);
  for (const p of pair) await morning(p, 5);
  const during = await say(B, 'ole');
  t.check('G8 · mitten im Kapitel spricht Ole vom Steg', during === ole.story.during, during);
  // Der See selbst ist Sache der anderen Tore: hier nur die Zustimmungen, wie sie dort gegeben werden
  const at = async (id) => center(await anchorCell(A, 'spiegelsee', id));
  await Promise.all(pair.map((p, i) => at('story-stein').then((c) => go(p, c, { near: 1 + i * 0.7 }))));
  for (const p of pair) await agreeHere(p);
  await step(pair, 'spiegelsee', 'schleuse');
  await Promise.all([[A, 'schleuse-west'], [B, 'schleuse-ost']].map(async ([p, id]) => go(p, await at(id))));
  await agreeHere(A, 'mark'); await agreeHere(B, 'partnerMark');
  await step(pair, 'spiegelsee', 'waechter');
  await Promise.all(pair.map(async (p, i) => go(p, await at('waechter'), { near: 1 + i * 0.7 })));
  for (const p of pair) await dbg(p, (d) => d.request('story.agree', { chapterId: 'spiegelsee', stepId: 'waechter', purpose: 'riddle', choice: 'wasser-ableiten' }));
  await calmDown(pair, 'spiegelsee');
  await step(pair, 'spiegelsee', 'gabe');
  await Promise.all(pair.map(async (p, i) => go(p, await at('waechter'), { near: 1 + i * 0.7 })));
  for (const p of pair) await agreeHere(p);
  await deed(pair, 'spiegelsee', 'probe', { by: B });
  t.check('G4 · nach der Gabe und dem ersten Versuch am Hof (G5) schickt das Kapitel beide zu Ole', await dbg(B, (d) => d.step()?.id) === 'heimkehr');
  await shot(A, 'ole-heimkehr-schritt');
  const after = await visit(pair, 'spiegelsee', 'heimkehr', { by: B });
  t.check('G8 · Ole sagt vor, während und nach dem Spiegelsee drei verschiedene Sätze', new Set([before, during, after]).size === 3 && !!after, J([before, during, after]));
  metrics.ole = { before, during, after };
  const cards = await Promise.all(pair.map(cardsOf));
  t.check('G4 · auf beiden Geräten schickt die Karte zum Kapitelende weiter zu Brannik', cards.every((c) => c?.length === 1 && /geschafft/.test(c[0]) && c[0].includes('Weiter geht es bei Brannik in Lindhain')), J(cards));
  t.check('G4 · der nächste Schritt steht auf beiden Geräten', (await Promise.all(pair.map((p) => dbg(p, (d) => `${d.step()?.chapterId}/${d.step()?.id}`)))).every((x) => x === 'kammgebirge/auftakt'));
});

await part('brannik', () => {
  const s = playedWorld('kammgebirge', 'probe', { day: 6, hour: 9, names: NAMES }), w = open(s), [a, b] = w.ids, [x, y, z] = w.anchor('lindhain', 'work.brannik');
  for (const id of [a, b]) delete s.records.inventory[id].items[ORE];
  // B hat zwei Stück, A keins: Es genügt, wenn eine von beiden das Erz trägt
  s.records.inventory[b].items[ORE] = 2;
  for (const [id, dz] of [[a, 3], [b, 5]]) s.actors[id].pos = [x + 0.5, y, z + dz + 0.5];
  return s;
}, async (A, B) => {
  const pair = [A, B], amount = () => Promise.all(pair.map((p) => dbg(p, (d) => d.items()['block.ore_glimmer'] ?? 0)));
  const at = center(await anchorCell(A, 'lindhain', 'work.brannik'));
  await Promise.all(pair.map((p, i) => go(p, at, { near: 1.4 + i * 0.6 })));
  for (const p of pair) {
    const pos = await dbg(p, (d) => d.people().find((x) => x.id === 'brannik').pos);
    await face(p, [pos[0], pos[1] + 1.1, pos[2]]);
    t.check(`G4 · ${p.tag} sieht Brannik an: „Geben · Glimmererz“ geht dem Ansprechen vor`, await hintIs(p, 'Geben · Glimmererz') && (await dbg(p, (d) => d.use()?.kind)) === 'story.agree', await hint(p));
    await shot(p, `brannik-geben-${p.tag}`);
    await p.page.keyboard.press('KeyQ');
    if (p === A) t.check('G4 · eine Zustimmung reicht nicht, das Erz ist noch da', !!await until(B, (d) => Object.keys(d.records().story.kammgebirge?.votes?.step ?? {}).length === 1) && J(await amount()) === '[0,2]', J(await amount()));
  }
  await step(pair, 'kammgebirge', 'frei');
  t.check('G4 · genau ein Stück Glimmererz ist übergeben', J(await amount()) === '[0,1]', J(await amount()));
  t.check('G4 · danach kommt die Karte zum Kapitelende auf beiden Geräten', (await Promise.all(pair.map(cardsOf))).every((c) => c?.length === 1 && c[0].includes('Mira')));
  await step(pair, 'daemmermoor', 'auftakt');
  const thanks = await say(A, 'brannik');
  t.check('G4 · danach dankt Brannik im Gespräch, das Erz bleibt im Gepäck', thanks === linesOf('brannik').chapters.kammgebirge && J(await amount()) === '[0,1]', J([thanks, await amount()]));
});

// ---------- G11 ----------
await part('fest', () => {
  const s = playedWorld('prolog', 'frei', { day: 9, hour: 20, names: NAMES });
  clockAt(s, 9, 20);
  s.records.villageHeard = { hedda: { chapter: 'prolog', day: 8 } };          // ihr Satz zum Prolog ist schon gefallen
  return s;
}, async (A, B) => {
  const pair = [A, B];
  await clock(A, B, 10, 6, 30);
  const first = [await morning(A, 10, 'karte-uebermorgen-A'), await morning(B, 10, 'karte-uebermorgen-B')];
  const soon = 'Übermorgen ist Blütenfest, 11 bis 17 Uhr auf dem Marktplatz.';
  t.check('G11 · zwei Tage vorher steht das Fest auf beiden Morgenkarten', first.every((x) => x.includes(soon)), J(first));
  for (const p of pair) {
    await openJournal(p, 'village');
    const fest = await node(p, '[data-view="journal"] [data-id="fest"]').textContent(), fabius = await node(p, '[data-view="journal"] [data-id="fabius"]').textContent();
    t.check(`G11 · ${p.tag}: Die Dorfseite nennt das nächste Fest und Fabius' Tage`, fest === 'Nächstes Fest: Blütenfest am 12. Frühling, in 2 Tagen, 11 bis 17 Uhr auf dem Marktplatz.' && /3\., 8\. und 12\. Tag/.test(fabius), J([fest, fabius]));
    await shot(p, `dorfseite-${p.tag}`);
    if (p === B) await phone(p, { width: 390, height: 844 }, () => shot(p, 'dorfseite-hoch'));
    if (p === B) await phone(p, { width: 844, height: 390 }, () => shot(p, 'dorfseite-quer'));
    await closeJournal(p);
  }
  await clock(A, B, 11, 9);
  const eve = [await morning(A, 11), await morning(B, 11)];
  t.check('G11 · am Tag dazwischen schweigt die Karte', eve.every((x) => !x.some((l) => /Blütenfest/.test(l))), J(eve));
  const hedda = await say(A, 'hedda');
  t.check('G11 · Hedda spricht am Tag vor dem Fest davon', hedda === FESTIVAL_EVE[1], hedda);
  await clock(A, B, 12, 9);
  const today = [await morning(A, 12, 'karte-heute-A'), await morning(B, 12)];
  t.check('G11 · am Festtag steht es wieder auf beiden Karten', today.every((x) => x.includes('Heute ist Blütenfest! Ab 11 Uhr auf dem Marktplatz in Lindhain.')), J(today));
  const guests = (p) => dbg(p, (d) => d.people().filter((e) => e.activity === 'festival').length);
  await clock(A, B, 12, 10, 50);
  const early = await Promise.all(pair.map(guests));
  await clock(A, B, 12, 11, 1);
  await until(B, (d) => d.people().filter((e) => e.activity === 'festival').length === 12);
  const now = await Promise.all(pair.map(guests));
  await clock(A, B, 12, 17, 1);
  await until(B, (d) => !d.people().some((e) => e.activity === 'festival'));
  const late = await Promise.all(pair.map(guests));
  t.check('G11 · gefeiert wird wirklich von 11 bis 17 Uhr', J([early, now, late]) === '[[0,0],[12,12],[0,0]]', J([early, now, late]));
});

// ---------- G19 ----------
const spring = FESTIVALS_AFTER.spring, FIRST = 12, SECOND = 12 + YEAR_DAYS;
for (const [year, day] of [[1, FIRST], [2, SECOND]]) await part(year === 1 ? 'jahr' : 'jahr zwei', () => {
  const s = playedWorld('finale', 'abspann', { day: 3, hour: 10, names: NAMES }), w = open(s), [a, b] = w.ids, m = w.anchor('lindhain', 'market');
  if (year === 2) s.records.villageFestival = { ...(s.records.villageFestival ?? {}), [FESTIVALS[0].id]: { year: 1, day: FIRST, first: 1 } };
  clockAt(s, day, 12);
  s.actors[a].pos = [m[0] + 0.5, m[1], m[2] + 3.5];
  s.actors[b].pos = [m[0] + 2.5, m[1], m[2] + 3.5];
  return s;
}, async (A, B) => {
  const want = year === 1 ? spring.description : spring.again.description, id = Object.keys(spring.again.lines ?? {})[0] ?? 'jorin';
  await talkTo(A, id);
  const greets = await spoken(A, id);
  t.check(`G19 · Jahr ${year}: Beim Ansprechen steht die Festbeschreibung dieses Jahres`, greets.includes(want), greets);
  await shot(A, `fest-jahr-${year}`);
  await closeVillage(A);
  const line = await say(B, id), wanted = (year === 2 && spring.again.lines?.[id]) || spring.lines[id] || want;
  t.check(`G19 · Jahr ${year}: ${id} sagt den Satz dieses Jahres`, line === wanted, line);
  (metrics.fest ??= []).push({ year, id, greets, line });
  if (year === 2) t.check('G19 · beide Jahre klingen verschieden', new Set(metrics.fest.map((x) => x.line)).size === metrics.fest.length && new Set(metrics.fest.map((x) => x.greets)).size === metrics.fest.length, J(metrics.fest));
});

const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), J(metrics, null, 2) + '\n');
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), t.lines.join('\n').replaceAll(process.env.HOME, '~') + '\n');
await closeAll(browser);
console.log(run.dir);
process.exit(failed ? 1 : 0);
