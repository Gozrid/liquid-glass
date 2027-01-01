// k32.mjs — Glimmertal, Korrekturen G22, G21 und G23 in einer echten Partie zu zweit (A Computer und Gastgeberin, B Tablet und Gast).
//
//   GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8132 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k32.mjs [feste] [danach] [himmel] [lichter] [linden] [woche]
//
// feste: vor dem Finale alle vier Feste mit echter Bedienung. A bringt etwas mit, B kommt mit leeren Händen. Der erste Beitrag ruft die andere,
//        eine Person nennt, was fehlt, der zweite bringt den gemeinsamen Moment und das Andenken, noch einmal gibt es nichts. Der Lichterabend läuft ab 17 Uhr von selbst und ist dabei dunkel
// danach: Blütenfest nach dem Finale, die Szene S26 beginnt erst mit dem gemeinsamen Moment
// himmel: Festtag im Winter um 16, 17, 19 und 22 Uhr, A auf dem Platz und B auf dem Hof sehen denselben Himmel, die Uhr bleibt, wie sie ist
// lichter: Lichterabend nach dem Finale, S29 beginnt im Dunkeln und führt ins Dunkle zurück
// woche: ein Geschenk je Person und Woche, die Karte sagt es vorher; drei Stufen im Tagebuch, Selmas dritte zeigt den Fund genau (G23)
// linden: Jorins Frage, erst verschiedene, dann dieselbe Antwort
import fs from 'node:fs';
import path from 'node:path';
import { assertServer, closeAll, launch, mod, runDir, sleep, tally } from '../lib.mjs';
import { sameLive } from './1i-licht-mess.mjs';
import * as H from './szene-hilfen.mjs';
import { anchorCell, clockTo, go, hold } from './7q-hilfen.mjs';
import { closeJournal, confirmed, statusText } from './6i-hilfen.mjs';
import { contribute, festAim, lightLamp, talkTo, village } from './dorf-hilfen.mjs';
import { open, playedWorld } from '../szenen/welt.mjs';

const { tickAt } = await import(mod('glimmer/sim/clock.js'));
const { FESTIVALS, personDef, sideStoryOf } = await import(mod('glimmer/content/people/index.js'));
const { FEST_SHARE } = await import(mod('glimmer/content/people/festbeitrag.js'));
const MOMENT = { spring: /^Eure Blüten leuchten auf/, summer: /^Ihr tauscht die Teller\. Für dich gibt es Möhrensuppe von Tom/, autumn: /^Hedda: „Zwei Sorten in zwei Körben!/, winter: /^Die große Laterne brennt/ };
await assertServer();
const only = process.argv.slice(2), run = runDir('k32', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally(), J = JSON.stringify, metrics = {}, NAMES = { 1: 'Lena', 2: 'Tom' }, logs = [];
const browser = await launch();
const [A, B] = await Promise.all([H.profile(browser, 'A', 'computer'), H.profile(browser, 'B', 'tablet')]), pair = [A, B];
await H.setFormat(B, 'tablet');
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 78 });
const note = (p, id) => H.dbg(p, (d, id) => d.records().villageFestival[id] ?? null, id);
const bags = (p) => H.dbg(p, (d) => { const r = d.records().inventory; return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.items])); });
const closeVillage = async (p) => { await H.node(p, `${village} [data-act="close"]`).click(); await H.node(p, village).waitFor({ state: 'hidden' }); };
const says = async (p, re) => { for (let i = 0; i < 120; i++) { const s = await statusText(p); if (re.test(s ?? '')) return s; await sleep(100); } return null; };
/** Punkte im Bild: Laternen und ihr Licht. */
const lamps = (p) => H.dbg(p, (d) => { const x = d.scene().props.filter((q) => q.kind === 'laterne'); return { n: x.length, bright: x.filter((q) => q.glow > 1).length, minute: d.time().minute, sky: d.scene().sky }; });
/** Gezeichneter Himmel: Nacht mit Sternen, ohne Sonne. */
const isDark = ({ sky }) => sky.stars > 0.95 && sky.light < 0.45 && !sky.sun;

async function part(name, build, fn) {
  if (only.length && !only.includes(name)) return;
  t.note(`--- ${name}`);
  const t0 = Date.now();
  try {
    const world = build();
    world.worldId = `k32-${name}`;
    await H.play(A, B, world);
    await fn();
    t.check(`${name}: beide Welten sind danach gleich`, !!await sameLive(A, B, 14000));
  } catch (err) {
    t.check(`${name}: ohne Abbruch`, false, err.stack);
    for (const p of pair) { await shot(p, `abbruch-${name}-${p.tag}`).catch(() => {}); t.note(`${p.tag}: ${J(await H.dbg(p, (d) => ({ pos: d.me().pos, use: d.use(), result: d.lastResult(), time: d.time() })).catch(() => null))}`); }
  }
  metrics[`${name}Sekunden`] = Math.round((Date.now() - t0) / 1000);
  await H.both(pair, (p) => H.leave(p).catch(async () => { await p.page.reload(); await H.stateIs(p, 'menu', 5000); }));
}
/** Beide auf dem Marktplatz, zur Festzeit des ersten Fests. */
function fest(state, day, bagsOf) {
  const w = open(state), m = w.anchor('lindhain', 'market');
  state.clock.tick = tickAt(day, 12);
  for (const k of ['calendar', 'farmday', 'tradeday']) state.records[k] = { main: { day } };
  w.ids.forEach((id, i) => { state.actors[id].pos = [m[0] + 0.5 - i, m[1], m[2] + 3.5]; state.records.inventory[id] = { items: { ...bagsOf[i] } }; });
  return state;
}

const OWN = { spring: 'item.crop.tulip', summer: 'item.food.corn_bread', autumn: 'item.crop.pumpkin', winter: 'block.lantern' };
await part('feste', () => fest(playedWorld('prolog', 'gabe', { names: NAMES }), 12, [{ ...Object.fromEntries(Object.values(OWN).map((id) => [id, 1])), 'item.crop.pumpkin': 3 }, {}]), async () => {
  metrics.feste = [];
  for (const [i, f] of FESTIVALS.entries()) {
    const day = i * 14 + 12, share = FEST_SHARE[f.season], winter = f.season === 'winter', name = f.name;
    if (i) await clockTo(pair, A, day, winter ? f.from - 1 : f.from + 1, winter ? 56 : 0);     // zum Lichterabend läuft die Uhr selbst über 17:00
    await H.until(B, (d) => d.people().filter((e) => e.activity === 'festival').length === 12, null, 20000);
    // B steht abseits und erfährt von A
    const m = await anchorCell(A, 'lindhain', 'market');
    await go(B, [m[0] - 5.5, m[1], m[2] + 5.5], { near: 1.5 }).catch(() => {});
    const before = await bags(A), [a, b] = await H.both(pair, (p) => H.dbg(p, (d) => d.actorId));
    await hold(A, OWN[f.season]);
    const mine = await contribute(A, { itemId: OWN[f.season], before: async (use) => { await sleep(300); await shot(A, `${f.season}-1-fadenkreuz`); metrics.feste.push({ fest: name, knopf: use.verb, was: use.what ?? '' }); } });
    t.check(`G21 · ${name}: Am Fadenkreuz steht „${share.act}“`, mine.verb === share.act && mine.itemId === OWN[f.season], J(mine));
    const call = await H.until(B, (d) => (d.invite() === 'festival' ? document.querySelector('[data-glim-invite]')?.textContent : null), null, 6000);
    t.check(`G21 · ${name}: B erfährt, dass Lena schon mitfeiert`, /Lena feiert schon mit/.test(call ?? ''), call ?? '');
    const half = await note(B, f.id);
    t.check(`G21 · ${name}: mit nur einem Beitrag kein gemeinsamer Moment`, half?.by[a] === OWN[f.season] && half.shared === undefined, J(half));
    // Eine Person sagt, was fehlt
    const guest = await H.dbg(B, (d) => { const me = d.me().pos; return d.people().filter((e) => e.activity === 'festival').sort((x, y) => Math.hypot(x.pos[0] - me[0], x.pos[2] - me[2]) - Math.hypot(y.pos[0] - me[0], y.pos[2] - me[2]))[0].id; });
    await talkTo(B, guest);
    const missing = await H.node(B, `${village} [data-fest="missing"]`).textContent();
    await shot(B, `${f.season}-2-was-fehlt`);
    t.check(`G21 · ${name}: Die Tafel von ${guest} sagt, was noch fehlt`, missing === `Lena hat schon etwas gebracht. Es ${share.count > 1 ? 'fehlen' : 'fehlt'} noch ${share.own}.`, missing);
    await closeVillage(B);
    if (winter) { const dark = await H.both(pair, lamps); metrics.dunkel = dark; t.check('G21 · Lichterabend: kurz nach 17 Uhr ist es dunkel, und keine Laterne brennt hell', dark.every((x) => x.minute >= f.from * 60 && x.minute < 19 * 60 && isDark(x) && x.n > 6 && x.bright === 0), J(dark)); await H.dbg(A, (d) => d.look(-0.9, 0)); }
    // B hat nichts dabei und bekommt etwas geschenkt
    const lent = await contribute(B, { before: () => shot(B, `${f.season}-3-leihgabe`) });
    t.check(`G21 · ${name}: Mit leeren Händen steht „${share.lend.act}“`, lent.verb === share.lend.act && lent.itemId === share.lend.itemId, J(lent));
    if (winter) {
      const wait = await says(A, /Faden auf die große Laterne/);
      t.check('G21 · Lichterabend: beide Laternen hängen, jetzt fehlt der Faden', !!wait && (await note(A, f.id)).shared === undefined, wait ?? '');
      await lightLamp(B, { before: async () => { await sleep(400); await shot(B, 'winter-4-dunkel'); } });
      await sleep(1200);
      await shot(B, 'winter-5-lichter-gehen-an');
    }
    const shared = await H.both(pair, (p) => H.until(p, (d, id) => (Number.isSafeInteger(d.records().villageFestival[id]?.shared) ? d.records().villageFestival[id].shared : null), f.id, 8000));
    t.check(`G21 · ${name}: Der gemeinsame Moment ist auf beiden Geräten da`, shared.every(Boolean) && shared[0] === shared[1], J(shared));
    const cheer = await H.both(pair, (p) => H.dbg(p, (d) => (d.scene().props.filter((x) => String(x.id).startsWith('fest.moment')).length)));
    await H.dbg(A, (d) => d.look(-0.95, -0.18));
    await sleep(500);
    await shot(A, `${f.season}-6-moment`);
    t.check(`G21 · ${name}: Beide sehen ihn`, cheer.every((n) => n === 1), J(cheer));
    const told = await says(A, MOMENT[f.season]);
    t.check(`G21 · ${name}: Der Satz zum Moment steht im Bild`, !!told, told ?? await statusText(A));
    const after = await bags(B), { itemId, count } = share.keepsake, had = (x, id, item) => x[id][item] ?? 0;
    const spent = itemId === OWN[f.season] ? share.count : 0;
    t.check(`G21 · ${name}: jede bekommt ${count} × ${itemId}, die Leihgabe bleibt draußen`, had(after, a, itemId) === had(before, a, itemId) - spent + count && had(after, b, itemId) === had(before, b, itemId) + count
      && (share.lend.itemId === itemId || had(after, b, share.lend.itemId) === had(before, b, share.lend.itemId)), J({ vorher: before, nachher: after }));
    if (winter) { await sleep(6000); const lit = await H.both(pair, lamps); metrics.hell = lit; await shot(A, 'winter-7-alle-lichter'); t.check('G21 · Lichterabend: danach brennen alle Laternen vor dunklem Himmel, lange vor Sonnenuntergang', lit.every((x) => x.bright > 6 && isDark(x) && x.minute < 20 * 60), J(lit)); }
    // Noch einmal: nur noch ansehen
    const again = await festAim(A, { keep: true });
    await A.page.keyboard.press('KeyQ');
    const done = await H.node(A, `${village} [data-fest="done"]`).textContent(), buttons = await H.node(A, `${village} [data-key^="village.festival:"]`).count();
    t.check(`G21 · ${name}: Noch einmal gibt es nichts`, again.verb === 'Ansehen' && done === 'Ihr habt zusammen gefeiert.' && buttons === 0 && J(await bags(A)) === J(after), J([again.verb, done, buttons]));
    await closeVillage(A);
  }
});

await part('danach', () => fest(playedWorld('finale', 'abspann', { names: NAMES }), 12, [{ 'item.crop.tulip': 1 }, {}]), async () => {
  await sleep(1500);
  t.check('S26 · beginnt nicht schon beim Betreten des Platzes', !(await H.film(A)).main);
  await contribute(A);
  await sleep(1500);
  t.check('S26 · und nicht mit dem ersten Beitrag', !(await H.film(A)).main);
  const [, seen] = await Promise.all([contribute(B), H.both(pair, (p) => H.plays(p, 'fest.fruehling'))]);
  t.check('S26 · der gemeinsame Moment eröffnet die Szene auf beiden Geräten', seen.every(Boolean));
  await H.both(pair, (p) => H.over(p, 60000));
  const done = await H.both(pair, (p) => H.dbg(p, (d) => d.records().story.folgejahr.done));
  t.check('S26 · Vermerk und Gabe stehen', done.every((x) => x.includes('fest.spring')), J(done));
});

/** Festtag im Winter, kurz vor der Stunde hour. */
function winterDay(state, hour, minute, bagsOf = [{}, {}]) {
  const s = fest(state, 54, bagsOf);
  s.clock.tick = tickAt(54, hour, minute);
  return s;
}
await part('himmel', () => {
  const s = winterDay(playedWorld('prolog', 'gabe', { names: NAMES }), 13, 0), w = open(s);
  s.actors[w.ids[1]].pos = w.anchor('weidenhang', 'spawn.1').map((v, i) => v + (i === 1 ? 0 : 0.5));
  return s;
}, async () => {
  metrics.himmel = [];
  await H.dbg(A, (d) => d.look(0, 0.12)); await H.dbg(B, (d) => d.look(0.6, 0.05));
  for (const [hour, want] of [[13, 'Tag'], [16, 'Abend'], [17, 'Nacht'], [19, 'Nacht'], [22, 'Nacht']]) {
    await clockTo(pair, A, 54, hour);
    await sleep(700);
    // Die Anzeige folgt der Uhr ein paar Bilder später: am Minutenwechsel noch einmal lesen, höchstens eine halbe Sekunde
    const sky = async (p) => { for (let n = 0; ; n++) { const x = await H.dbg(p, (d) => ({ label: d.time().label, sky: d.scene().sky, weather: d.scene().weather, music: d.audio().music.scene, clock: document.querySelector('.glim-hud-clock')?.textContent })); if (n === 5 || x.clock?.includes(x.label)) return x; await sleep(100); } };
    const seen = await H.both(pair, sky);
    metrics.himmel.push({ hour, seen });
    for (const p of pair) await shot(p, `himmel-${hour}-${p.tag}`);
    const fits = { Tag: (x) => x.sky.light === 1 && x.sky.stars === 0, Abend: (x) => x.sky.light < 0.9 && x.sky.light > 0.6 && !!x.sky.sun, Nacht: isDark }[want];
    t.check(`G21 · Festtag im Winter, ${hour} Uhr: Himmel zeigt ${want}, auf dem Platz wie auf dem Hof`, seen.every(fits) && Math.abs(seen[0].sky.light - seen[1].sky.light) < 0.03, J(seen.map((x) => [x.label, x.sky.light, x.sky.stars])));
    t.check(`G21 · ${hour} Uhr: Die Uhr im Bild geht normal, die Musik auf dem Hof passt zum Himmel`, seen.every((x) => x.label.startsWith(`${hour}:`) && x.clock.includes(x.label)) && seen[1].music?.night === (want === 'Nacht'), J(seen.map((x) => [x.clock, x.music])));
  }
});

await part('lichter', () => winterDay(playedWorld('finale', 'abspann', { names: NAMES }), 16, 56, [{ 'block.lantern': 1 }, { 'block.lantern': 1 }]), async () => {
  await H.until(A, (d) => d.time().hour >= 17, null, 15000);
  await contribute(A, { itemId: 'block.lantern' }); await contribute(B, { itemId: 'block.lantern' });
  // Jedes gezeichnete Bild vom Faden bis nach der Szene: der Himmel wird nie hell
  for (const p of pair) await H.dbg(p, (d) => { const s = window.himmelSpur = { n: 0, light: 0, stars: 1, live: 0 }; (function look() { const x = d.scene()?.sky; if (x) { s.n += 1; s.light = Math.max(s.light, x.light); s.stars = Math.min(s.stars, x.stars); s.live += d.film().live ? 1 : 0; } s.raf = requestAnimationFrame(look); })(); });
  const [, seen] = await Promise.all([lightLamp(B), H.both(pair, (p) => H.plays(p, 'fest.winter'))]);
  t.check('S29 · der gemeinsame Moment eröffnet die Szene auf beiden Geräten', seen.every(Boolean));
  await H.both(pair, (p) => H.over(p, 90000));
  await sleep(1500);
  const trail = await H.both(pair, (p) => H.dbg(p, (d) => { const { raf, ...s } = window.himmelSpur; cancelAnimationFrame(raf); return { ...s, label: d.time().label }; }));
  metrics.s29 = trail;
  t.check('S29 · vor, in und nach der Szene bleibt es dunkel, ohne Sprung in den Tag', trail.every((x) => x.n > 100 && x.live > 50 && x.light < 0.45 && x.stars > 0.95), J(trail));
  await shot(A, 'lichter-nach-s29');
});

await part('linden', () => {
  const s = playedWorld('altwald', 'heimkehr', { day: 4, hour: 9, names: NAMES }), story = sideStoryOf('jorin'), i = story.steps.findIndex((x) => x.choices), w = open(s);
  s.records.villageReputation = { jorin: { value: 9 } };
  s.records.sideStory = { jorin: { step: story.steps[i].id, done: story.steps.slice(0, i).map((x) => x.id) } };
  const at = w.anchor('lindhain', 'work.jorin');
  w.ids.forEach((id, k) => { s.actors[id].pos = [at[0] + 1.5 + k, at[1], at[2] + 1.5]; });
  return s;
}, async () => {
  const pick = (p, id) => confirmed(p, () => H.node(p, `${village} [data-choice="${id}"]`).click());
  for (const p of pair) await talkTo(p, 'jorin');
  await pick(A, 'dorf'); await pick(B, 'hof');
  await sleep(500);
  t.check('G22 · verschiedene Antworten entscheiden nichts', (await H.both(pair, (p) => H.dbg(p, (d) => d.records().sideStory.jorin.choice ?? null))).every((c) => c === null));
  await shot(B, 'linden-verschieden');
  await pick(A, 'hof');
  const got = await H.both(pair, (p) => H.until(p, (d) => d.records().sideStory.jorin.choice ?? null, null, 6000));
  t.check('G22 · dieselbe Antwort gilt für beide', J(got) === '["hof","hof"]', J(got));
  await shot(A, 'linden-entschieden');
});

await part('woche', () => {
  const s = playedWorld('prolog', 'gabe', { day: 9, hour: 9, names: NAMES }), w = open(s), at = w.anchor('lindhain', 'work.lotte'), { gift, alsoLikes } = personDef('lotte');
  w.ids.forEach((id, k) => { s.actors[id].pos = [at[0] + 1.5, at[1], at[2] + 1.5 + k]; s.records.inventory[id] = { items: { [gift.itemId]: 2, [alsoLikes.itemId]: 2 } }; });
  s.records.villageReputation = { selma: { value: 20 } };
  s.records.find = { main: { n: 2, pos: [at[0] + 40, at[1], at[2] + 6] } };
  return s;
}, async () => {
  const { gift, alsoLikes } = personDef('lotte'), key = (id) => `${village} [data-key="village.gift:${id}"]`;
  await talkTo(A, 'lotte'); await talkTo(B, 'lotte');
  t.check('G23 · vorher sagt die Karte nichts', await H.node(A, `${village} [data-gift="given"]`).count() === 0);
  await confirmed(A, () => H.node(A, key(gift.itemId)).click());
  await sleep(600);
  for (const p of pair) {
    const line = await H.node(p, `${village} [data-gift="given"]`).textContent().catch(() => '');
    t.check(`G23 · ${p.tag}: Danach steht es auf der Karte, beide Geschenke ruhen`, line === 'Diese Woche habt ihr Lotte schon beschenkt.' && await H.node(p, key(gift.itemId)).isDisabled() && await H.node(p, key(alsoLikes.itemId)).isDisabled(), line);
    await shot(p, `woche-beschenkt-${p.tag}`);
    await closeVillage(p);
  }
  await H.openJournal(B, 'village');
  const rows = await B.page.locator('[data-view="journal"] [data-person="lotte"] .glim-journal-unlocks li').count();
  t.check('G23 · Das Tagebuch zeigt drei Stufen', rows === 3, String(rows));
  await B.page.locator('[data-view="journal"] [data-person="selma"]').scrollIntoViewIfNeeded();
  await shot(B, 'woche-tagebuch');
  await closeJournal(B);
  await H.openJournal(A, 'map');
  const text = await H.node(A, '[data-view="journal"]').innerText();
  t.check('G23 · Selmas dritte Stufe zeigt den Fund mit seiner Stelle', /Etwas glitzert hier/.test(text) && !/irgendwo im Kreis/.test(text));
  await shot(A, 'woche-karte');
  await closeJournal(A);
});

for (const p of pair) logs.push(...p.logs);
const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), J(metrics, null, 2) + '\n');
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), t.lines.join('\n').replaceAll(process.env.HOME, '~') + '\n');
await closeAll(browser);
console.log(run.dir);
process.exit(failed ? 1 : 0);
