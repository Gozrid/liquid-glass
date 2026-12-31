// k27.mjs — Glimmertal, Korrekturen W2 und G10 in einer echten Partie zu zweit (A Computer und Gastgeberin, B Tablet und Gast).
// Regeln und Zahlen prüft unit/k27.test.mjs, den Sieg nur mit Maus und Fingern echt-kampf.mjs.
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8127 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k27.mjs [kampf] [raetsel] [umschalten] [welt11]
//
//   kampf       jeder der fünf Wächter bis zum Sieg, Bild und Satz jeder Phase auf beiden Geräten
//   raetsel     jeder der fünf: gemeinsam falsch (er schüttelt auf beiden Geräten den Kopf), gemeinsam richtig, die Handlung, die Verneigung auf beiden Geräten
//   umschalten  mitten im Kampf auf „Friedlich“ und zurück, Tagebuch und Kampfzeile in allen Formaten
//   welt11      die Musterwelt aus 1.1, die mitten im Kampf am Schleusenwächter steht
import fs from 'node:fs';
import path from 'node:path';
import { answerFigure, assertServer, closeAll, devApp, launch, mod, openContext, runDir, sleep, tally } from '../lib.mjs';
import { WIN, connect, dbg, loaded, sameLive, stateIs, until, way } from './1i-licht-mess.mjs';
import { closeJournal, command, journalAction, lookAt, openJournal } from './6i-hilfen.mjs';
import { calmDown, fight, guardianOf, vote } from './waechter-hilfen.mjs';
import { places } from '../waechter.mjs';
import { open, playedWorld } from '../szenen/welt.mjs';

const { decodeWorld, encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { STORY_CHAPTERS, blockTable } = await import(mod('glimmer/content/catalog.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { GUARDIANS } = await import(mod('glimmer/content/creatures.js'));
await assertServer();
const only = process.argv.slice(2);
const run = runDir('k27', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally(), J = JSON.stringify, logs = [], metrics = {};
const browser = await launch();
const NAMES = { 1: 'Lena', 2: 'Tom' };
const FORMATS = { tablet: [1180, 820], 'tablet-hoch': [820, 1180], hoch: [390, 844], quer: [844, 390] };
const FIGHTS = ['altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor', 'finale']
  .map((chapter) => { const steps = STORY_CHAPTERS[chapter].steps, i = steps.findIndex((s) => s.agree === 'encounter'); return { chapter, before: steps[i - 1].id, step: steps[i], next: steps[i].next }; });
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 76 });
const text = (p, sel) => p.page.evaluate(([w, s]) => { const e = document.querySelector(`${w} ${s}`); return e?.getClientRects().length ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, [WIN, sel]);
const line = (p) => text(p, '[data-glim-fight]');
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
const size = async (p, name) => { const [width, height] = FORMATS[name]; await p.page.setViewportSize({ width, height }); await sleep(700);
  const anyway = p.page.locator(`${WIN} .glim-turn [data-act="sideways"]`);          // Handy quer: „Bitte hochkant“
  if (await anyway.count()) await anyway.click(); };

async function pairIn(world) {
  const pair = [];
  for (const [i, box] of [{ width: 1280, height: 800 }, { width: 1180, height: 820, hasTouch: true }].entries()) {
    const p = await openContext(browser, { ...box, tag: `${'AB'[i]}: ` });
    p.tablet = !!i;
    p.tag = 'AB'[i];
    p.page.setDefaultTimeout(12000);
    pair.push(p);
    await devApp(p.page);
    await stateIs(p, 'menu');
  }
  const [A, B] = pair;
  await A.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: 'k27.world', mimeType: 'application/json', buffer: Buffer.from(typeof world === 'string' ? world : encodeWorld(world)) });
  await A.page.locator(`${WIN} .glim-world [data-act="open-world"]`).first().click();
  await answerFigure(A.page);
  await B.page.click(way('join'));
  if (!(await connect(A, B)).ok) throw new Error('keine gemeinsame Partie');
  await loaded(A); await loaded(B);
  return pair;
}
async function part(group, name, world, fn) {
  if (only.length && !only.includes(group) && !only.includes(name)) return;
  t.note(`--- ${name}`);
  const t0 = Date.now();
  let pair = [];
  try {
    pair = await pairIn(await world());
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
/** Beide am Wächter, mit freier Sicht auf ihn. */
function guardWorld({ chapter, before, step }, peaceful) {
  return beside(playedWorld(chapter, before, { hour: 10, names: NAMES, peaceful }), step);
}
function beside(s, step) {
  const w = open(s), [x, y, z] = w.anchor(step.mark.placeId, step.mark.anchorId);
  const solid = (x, h, z) => !!w.blocks.list[w.world.getIndex(x, h, z)]?.solid, cells = new Set();
  for (let u = x - 12; u <= x + 12; u++) for (let v = z - 12; v <= z + 12; v++) if (solid(u, y - 1, v) && !solid(u, y, v) && !solid(u, y + 1, v) && w.world.getBlock(u, y, v) !== 'block.water') cells.add([u, v].join());
  const spots = places(cells, [x, y, z]);
  w.ids.forEach((id, i) => { s.actors[id].pos = [spots[i][0], y, spots[i][2]]; });
  return sorted(s);
}
const story = (p, id) => dbg(p, (d, id) => d.records().story[id], id);

for (const f of FIGHTS) await part('kampf', `kampf-${f.chapter}`, () => guardWorld(f, false), async (A, B) => {
  const seen = {}, id = f.step.encounter.id;
  const watch = async (p, g) => {
    if (!['warn', 'offen'].includes(g.phase)) return;
    const mine = g.target === await dbg(p, (d) => d.actorId), key = `${g.phase}-${mine ? 'angesehen' : 'andere'}`;
    if (seen[`${key}-${p.tag}`]) return;
    seen[`${key}-${p.tag}`] = 'fehlt';
    await sleep(g.phase === 'warn' ? 500 : 60);
    const says = await line(p);
    // Unter Last kann die Phase inzwischen vorbei sein: dann zählt das nächste Mal
    const now = await guardianOf(p);
    if (now?.phase !== g.phase || now.start !== g.start) { delete seen[`${key}-${p.tag}`]; return; }
    if (says) seen[`${key}-${p.tag}`] = says;
    await shot(p, `kampf-${f.chapter}-${key}-${p.tag}`);
  };
  const { hits, ms } = await fight([A, B], f.chapter, { watch });
  const end = await Promise.all([A, B].map((p) => until(p, (d, [id, next]) => (d.records().story[id].step === next ? d.records().story[id] : null), [f.chapter, f.next], 5000)));
  t.check(`W2 · ${GUARDIANS[id].name} fällt nach ${f.step.encounter.hits} Runden, auf beiden Geräten`, end.every(Boolean) && hits >= f.step.encounter.hits - 1, J({ hits, sekunden: Math.round(ms / 1000) }));
  metrics[`${f.chapter}KampfSekunden`] = Math.round(ms / 1000);
  metrics[`${f.chapter}Saetze`] = seen;
  t.check(`W2 · ${GUARDIANS[id].name}: die Kampfzeile sagt beiden, was dran ist`, Object.values(seen).length >= 6 && !Object.values(seen).includes('fehlt'), J(seen));
  const mut = await Promise.all([A, B].map((p) => dbg(p, (d) => d.fight().mut)));
  t.note(`Mut danach ${J(mut)}, ${Math.round(ms / 1000)} s`);
});

for (const f of FIGHTS) await part('raetsel', `raetsel-${f.chapter}`, () => guardWorld(f, true), async (A, B) => {
  const { id, answer } = f.step.encounter, def = GUARDIANS[id], [wrong] = f.step.encounter.choices.filter((c) => c !== answer);
  await Promise.all([A, B].map(async (p) => { const g = await until(p, (d) => d.fight().guardians[0] ?? null); await lookAt(p, [g.pos[0], g.pos[1] + 1.4, g.pos[2]]); }));
  await journalAction(A, `riddle-${wrong}`);
  await openJournal(B, 'chapter');
  await shot(B, `raetsel-${f.chapter}-tagebuch`);
  await command(B, `riddle-${wrong}`).click();
  await closeJournal(B);
  const no = await Promise.all([A, B].map(async (p) => { const v = await until(p, (d) => d.fight().guardians[0]?.no ?? null, null, 5000); await shot(p, `raetsel-${f.chapter}-kopfschuetteln-${p.tag}`); return v; }));
  const after = await story(B, f.chapter);
  t.check(`G10 · ${def.name}: gemeinsam falsch leert die Stimmen, er schüttelt auf beiden Geräten den Kopf`, no.every((v) => v !== null) && after.encounter.wrong?.n === 1 && !Object.keys(after.votes?.riddle ?? {}).length, J([no, after]));
  await openJournal(A, 'chapter');
  const page = await text(A, '[data-view="journal"][data-open="true"]');
  t.check(`G10 · ${def.name}: seine Antwort steht im Tagebuch`, page.includes(def.riddle.wrong[wrong]), page.slice(0, 400));
  await closeJournal(A);
  await vote([A, B], answer);
  await openJournal(A, 'chapter');
  const told = await text(A, '[data-view="journal"][data-open="true"]');
  t.check(`G10 · ${def.name}: danach steht dort, was zu tun ist`, told.includes(def.riddle.calm.text), told.slice(0, 400));
  await closeJournal(A);
  await sleep(1500);
  t.check(`G10 · ${def.name}: ohne die Handlung geht es nicht weiter`, (await story(B, f.chapter)).step === f.step.id);
  let bows = null;
  const watch = async () => { bows = await Promise.all([A, B].map(async (p) => { const g = await until(p, (d) => { const g = d.fight().guardians[0]; return g?.calm?.at && g.age > 0.7 ? g : null; }, null, 15000); await shot(p, `raetsel-${f.chapter}-verneigung-${p.tag}`); return !!g; })); };
  const next = await calmDown([A, B], f.chapter, { watch });
  t.check(`G10 · ${def.name}: ${def.riddle.calm.kind} gelingt zu zweit, er verneigt sich auf beiden Geräten`, next === f.next && bows.every(Boolean), J([next, bows]));
});

await part('umschalten', 'umschalten', () => guardWorld(FIGHTS[0], false), async (A, B) => {
  await fight([A, B], 'altwald', { rounds: 1 });
  for (const name of Object.keys(FORMATS)) {
    await size(B, name);
    const on = await until(B, () => { const e = document.querySelector('[data-glim-fight]'); return e?.getClientRects().length && e.innerText.trim() ? e.innerText : null; }, null, 15000);
    const hit = await touching(B, '[data-glim-fight]');
    await shot(B, `zeile-${name}`);
    t.check(`W2 · ${name}: die Kampfzeile liegt frei`, !!on && !hit.length, J([on, hit]));
  }
  for (const name of ['hoch', 'quer', 'tablet']) { await size(B, name); await openJournal(B, 'chapter'); await sleep(200); await shot(B, `tagebuch-kampf-${name}`); await closeJournal(B); }
  await size(B, 'tablet');
  await journalAction(A, 'peaceful');
  const calm = await until(B, (d) => { const g = d.fight().guardians[0]; return g?.peaceful ? g : null; });
  t.check('W2 · „Friedlich“ mitten im Kampf beendet Ausholen und Flächen, die Runde bleibt', !!calm && !calm.zones.length && calm.phase === null && calm.hits >= 1, J(calm));
  for (const name of ['hoch', 'quer']) { await size(B, name); await openJournal(B, 'chapter'); await sleep(200); await shot(B, `tagebuch-friedlich-${name}`); await closeJournal(B); }
  await size(B, 'tablet');
  await vote([A, B], 'verbinden');
  t.check('W2 · das Rätsel führt zum nächsten Schritt', await calmDown([A, B], 'altwald') === 'gabe');
});

await part('welt11', 'welt11', () => {
  // Eine der beiden steht im Stand am Stammplatz im Dorf. Hier fangen beide am Steg an, sonst wartet er, wie er soll
  const file = fs.readFileSync(path.join(import.meta.dirname, '../fixtures/saves/tal-mitte-1.1.glimmertal.world'), 'utf8');
  return beside(decodeWorld(file, { blocks: blockTable(), validatePlace }), STORY_CHAPTERS.spiegelsee.steps.find((x) => x.id === 'waechter'));
}, async (A, B) => {
  const rec = await story(A, 'spiegelsee');
  t.check('W2 · die Welt aus 1.1 steht am Schleusenwächter, ein Treffer zählt als eine Runde', rec.step === 'waechter' && rec.encounter.hits >= 1, J(rec));
  t.check('W2 · „Friedlich“ stand dort aus', (await dbg(A, (d) => d.records().storySettings.main?.peaceful ?? false)) === false);
  const { ms } = await fight([A, B], 'spiegelsee', {});
  t.check('W2 · der Kampf aus 1.1 geht zu Ende', (await story(B, 'spiegelsee')).step === 'gabe', `${Math.round(ms / 1000)} s`);
});

fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${J({ ...metrics, zeilen: t.lines }, null, 1)}\n`);
const failed = t.done(logs);
await closeAll(browser);
console.log(path.relative(process.cwd(), run.dir));
process.exit(failed ? 1 : 0);
