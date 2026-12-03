import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, desktop, mod, openProfile, runDir, storeInstall, tally } from '../lib.mjs';
import { WIN, connect, dbg, head, ses, stateIs, until, way } from './1i-licht-mess.mjs';
import { aim, board, change, click, face, go, invoke, items, openSaved, panel, records, select, shared, slot } from './2i-hof-hilfen.mjs';

await assertServer();

const { tickAt } = await import(mod('glimmer/sim/clock.js'));
const run = runDir('3m');
const t = tally();
const profiles = ['3m-a', '3m-b'];
const started = performance.now();
const bench = [12, 20, -45];
const first = [10, 20, -42];
const second = [12, 20, -42];
const chest = 'block.chest';
const seed = 'item.seed.carrot';
const recipe = 'recipe.chest';
const village = '[data-view="village"]:not([hidden])';
const outcome = {};

const shot = (p, file) => p.page.screenshot({ path: path.join(run.dir, file + '.jpg'), type: 'jpeg', quality: 74 });

async function join(host, guest) {
  await guest.page.click(way('join'));
  assert.ok(await stateIs(guest, 'lobby'));
  const r = await connect(host, guest);
  assert.ok(r.ok);
  return r;
}

async function craftPanel(p, locked) {
  await invoke(p, bench, 'craft');
  const recipeButton = board('craft', 'recipe', `[data-recipe="${recipe}"]`);
  assert.equal(await p.page.locator(WIN + ' ' + recipeButton).getAttribute('data-locked'), String(locked));
  await click(p, recipeButton);
  const make = p.page.locator(WIN + ' ' + board('craft', 'make', `[data-recipe="${recipe}"]`));
  assert.equal(await make.isDisabled(), locked);
  return make;
}

const toBench = (p) => go(p, [0.5, -29.5], [0.5, -43.5], [11.5, -43.5]);
const toHedda = (p) => go(p, [0.5, -43.5], [0.5, -32.5], [-16.5, -32.5, 0.17], [-16.5, -29.7, 0.17]);
const fromHedda = (p) => go(p, [-16.5, -32.5, 0.17], [0.5, -32.5], [0.5, -43.5], [11.5, -43.5]);
const closeBoard = (p, view) => click(p, board(view, 'done'));
const stored = (p, pos) => dbg(p, (d, key) => d.records().chest?.[key]?.items ?? {}, pos.join(','));
const visibleBlock = (p, pos, id) => until(p, (d, [pos, id]) => d.block(...pos) === id, [pos, id]);

async function place(p, pos) {
  const below = [pos[0], pos[1] - 1, pos[2]];
  await face(p, [below[0] + 0.5, below[1] + 0.98, below[2] + 0.5]);
  assert.ok(await until(p, (d, cell) => d.target()?.adjacent?.join() === cell.join(), pos));
  await p.page.locator(WIN + ' .glim-play canvas').first().click({ button: 'right' });
  assert.ok(await visibleBlock(p, pos, chest));
}

let A, B;
try {
  [A, B] = await Promise.all(profiles.map((name) => openProfile(name, { fresh: true })));
  await Promise.all([desktop(A.page), desktop(B.page)]);
  assert.deepEqual(await Promise.all([storeInstall(A.page), storeInstall(B.page)]), [true, true]);
  await A.page.click(way('build'));
  await A.page.locator(WIN + ' button[data-act="lindhain"]').click();
  assert.ok(await stateIs(A, 'builder'));
  await click(A, '.glim-ed [data-act="test"]');
  assert.ok(await stateIs(A, 'lobby'));
  outcome.verbindung = await join(A, B);

  // Abend: Hedda steht an ihrer Haustür und der Werkbankplatz ist frei.
  await dbg(A, (d, tick) => d.setClock(tick), tickAt(1, 19, 30));
  await go(A, [5.5, -29.5]);
  await toBench(A);
  await craftPanel(A, true);
  assert.match(await A.page.locator(WIN + ' [data-view="craft"] [data-missing]').textContent(), /Ruf 3.*Hedda.*Auftrag/);
  t.check('Werkbank zeigt den gesperrten Bauplan und beide Wege zur Freischaltung', true);
  await shot(A, '01-bauplan-gesperrt');
  await closeBoard(A, 'craft');

  await toHedda(A);
  const hedda = await dbg(A, (d) => d.people().find(({ id }) => id === 'hedda')?.pos);
  assert.ok(hedda);
  await face(A, [hedda[0], hedda[1] + 1.05, hedda[2]]);
  await invoke(A, null, 'village');
  const quest = (step) => village + ` [data-key="village.quest.${step}:"]`;
  assert.match(await A.page.locator(WIN + ' ' + village).textContent(), /Bauplan ab gemeinsamem Ruf 3/);
  await change(A, () => click(A, quest('accept')));
  await change(A, () => click(A, quest('complete')));
  await A.page.locator(WIN + ' ' + village).getByText(/Bauplan für die Gemeinschaftstruhe freigeschaltet/).waitFor();
  assert.ok(await until(B, (d) => d.records().villageQuest?.hedda?.stage === 'completed'));
  t.check('Heddas abgeschlossener Auftrag schaltet den Bauplan in beiden Profilen frei', true);
  await shot(A, '02-auftrag-bauplan');
  await click(A, village + ' [data-act="close"]');

  await fromHedda(A);
  const make = await craftPanel(A, false);
  await click(A, board('craft', 'more'));
  await change(A, () => make.click());
  assert.equal(await items(A, chest), 2);
  assert.equal(await items(A, 'block.plank'), 32);
  t.check('An der Werkbank entstehen zwei Gemeinschaftstruhen für zwölf Planken', true);
  await closeBoard(A, 'craft');
  await slot(A, chest);
  await place(A, first);
  await place(A, second);
  assert.ok(await visibleBlock(B, second, chest));

  await go(B, [7.5, -29.5], [0.5, -29.5], [0.5, -43.5], [9.5, -43.5]);
  await invoke(A, first, 'chest');
  await select(A, 'chest', 'store', seed);
  await click(A, board('chest', 'more'));
  await change(A, () => click(A, board('chest', 'put')));
  assert.deepEqual(await stored(A, first), { [seed]: 2 });
  await closeBoard(A, 'chest');
  await invoke(A, second, 'chest');
  assert.deepEqual(await stored(A, second), {});
  await closeBoard(A, 'chest');

  await aim(A, first);
  assert.ok(await until(A, (d, pos) => d.target()?.hit.join() === pos.join(), first));
  const previous = await dbg(A, (d) => d.lastResult().actionId);
  await A.page.locator(WIN + ' .glim-play canvas').first().click();
  const rejected = await until(A, (d, id) => {
    const result = d.lastResult();
    return result?.actionId !== id ? result : null;
  }, previous);
  assert.equal(rejected?.reason, 'chest_not_empty');
  assert.ok(await visibleBlock(A, first, chest));
  t.check('Die zweite Truhe ist leer und eine belegte Truhe lässt sich nicht abbauen', true);

  const guestSeeds = await items(B, seed);
  await invoke(B, first, 'chest');
  await select(B, 'chest', 'stored', seed);
  await change(B, () => click(B, board('chest', 'take')));
  assert.equal(await items(B, seed), guestSeeds + 1);
  assert.ok(await until(A, (d, [key, item]) => d.records().chest[key]?.items[item] === 1, [first.join(','), seed]));
  await shot(B, '03-gast-entnimmt');
  await closeBoard(B, 'chest');
  t.check('Der Gast entnimmt die eingelagerte Möhrensaat und beide sehen den Rest', true);

  await A.page.keyboard.press('Escape');
  await A.page.locator(panel('save')).click();
  await Promise.all([A, B].map((p) => p.page.locator(WIN + ' .glim-hud-save[data-state="both"]').waitFor({ timeout: 15000 })));
  const worldId = (await head(A)).worldId;
  await Promise.all([ses(A, (s) => s.settled()), ses(B, (s) => s.settled())]);
  await Promise.all([A.page.reload(), B.page.reload()]);
  assert.deepEqual(await Promise.all([storeInstall(A.page), storeInstall(B.page)]), [false, false]);
  await openSaved(B, worldId);
  outcome.rollenwechsel = await join(B, A);
  assert.ok(await shared(A, B));
  assert.deepEqual(await stored(B, first), { [seed]: 1 });
  assert.deepEqual(await stored(B, second), {});
  assert.equal(await items(B, seed), guestSeeds + 1);
  assert.equal((await records(A)).villageQuest.hedda.stage, 'completed');
  t.check('Beim Rollenwechsel bleiben getrennte Truheninhalte, Inventar und Bauplan erhalten', true);
} catch (err) {
  t.check('Durchlauf abgeschlossen', false, err.stack || String(err));
  await Promise.all([A, B].map((p, i) => p && shot(p, `abbruch-${i}`).catch(() => {})));
} finally {
  outcome.sekunden = Math.round((performance.now() - started) / 1000);
  const logs = [A, B].flatMap((p) => p?.logs ?? []);
  await Promise.all([A?.close(), B?.close()]);
  fs.writeFileSync(path.join(run.dir, 'messwerte.json'), JSON.stringify(outcome, null, 2) + '\n');
  const failed = t.done(logs);
  fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), [
    `Aufruf: GLIMMER_ROOT=${WHERE} GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/3m.mjs`,
    `Profile: ${profiles.join(', ')} (dauerhaft, frisch angelegt)`,
    `Node ${process.version} · ${new Date().toISOString()} · ${outcome.sekunden} s`,
    ...t.lines, '',
  ].join('\n'));
  console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
  process.exitCode = failed ? 1 : 0;
}
