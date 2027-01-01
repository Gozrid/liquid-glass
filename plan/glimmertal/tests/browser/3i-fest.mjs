// Store-Probe zum Blütenfest. Uhr beschleunigt, Figuren laufen mit echten Tasten.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, desktop, mod, openProfile, runDir, storeInstall, tally } from '../lib.mjs';
import { WIN, connect, dbg, frames, newWorld, until, way } from './1i-licht-mess.mjs';
import { click, face, go, items, records, shared } from './2i-hof-hilfen.mjs';

await assertServer();

const { tickAt } = await import(mod('glimmer/sim/clock.js'));
const run = runDir('3i-fest');
const t = tally();
const profiles = ['3i-fest-a', '3i-fest-b'];
const panel = '[data-view="village"]:not([hidden])';
const start = performance.now();
const stats = {};
const day = 12;
const hedda = 'hedda';

async function capture(p, name) {
  assert.ok(await until(p, (d) => d.stats().chunks > 0 && d.stats().pendingJobs === 0, null, 25000), 'alle Meshes geladen');
  await p.page.locator('.kit-toast').first().waitFor({ state: 'hidden', timeout: 5000 });
  await frames(p, 8);
  await p.page.locator(WIN).screenshot({ path: path.join(run.dir, name + '.jpg'), type: 'jpeg', quality: 87 });
}

async function openPanel(p, personId, point) {
  if (!point) {
    const person = await dbg(p, (d, id) => d.people().find((entry) => entry.id === id), personId);
    assert.ok(person, `${personId} ist anwesend`);
    point = [person.pos[0], person.pos[1] + 1, person.pos[2]];
  }
  await face(p, point);
  const target = await until(p, (d, id) => d.use()?.panel === 'village' && d.use()?.personId === id, personId, 2500);
  assert.ok(target, `Dialogziel ${personId ?? 'Fest'}: ${JSON.stringify(await dbg(p, (d) => ({ feet: d.me().pos, target: d.use() })))}`);
  await p.page.keyboard.press('KeyQ');
  assert.ok(await until(p, (d, id) => d.panel()?.kind === 'village' && d.panel().personId === id, personId));
}

async function closePanel(p) {
  await click(p, `${panel} [data-act="close"]`);
  await p.page.locator(WIN + ' ' + panel).waitFor({ state: 'hidden', timeout: 5000 });
}

async function action(p, key) {
  const prior = await dbg(p, (d) => d.lastResult()?.actionId);
  await click(p, `${panel} [data-key="${key}:"]`);
  const result = await until(p, (d, prior) => {
    const result = d.lastResult();
    return result && result.actionId !== prior ? result : null;
  }, prior);
  assert.equal(result?.accepted, true, JSON.stringify(result));
}

let A, B;
try {
  [A, B] = await Promise.all(profiles.map((name) => openProfile(name, { fresh: true, width: 1440, height: 900 })));
  await Promise.all([desktop(A.page), desktop(B.page)]);
  assert.ok((await Promise.all([storeInstall(A.page), storeInstall(B.page)])).every(Boolean));
  await newWorld(A, 'Blütenfest in Lindhain');
  await B.page.click(way('join'));
  const joined = await connect(A, B);
  assert.equal(joined.ok, true, JSON.stringify(joined));
  stats.lobbyMs = joined.ms;
  t.check('zwei installierte Store-Profile über Lobbycodes verbunden', true, `${joined.ms} ms`);

  await dbg(A, (d, tick) => d.setClock(tick), tickAt(day, 12));
  for (const p of [A, B]) {
    const attendees = await until(p, (d) => d.people().filter((person) => person.activity === 'festival').length === 12);
    assert.ok(attendees, 'zwölf Figuren beim Blütenfest');
  }
  t.check('am 12. Frühling um 12 Uhr sehen beide zwölf Festgäste', true);

  // Zwischen Brunnen und Stand ist kein Durchgang, der Weg über den Platz führt südlich daran vorbei (G15)
  const crossing = [6.5, -29.5, 0.18];
  const gate = [6.5, -21.5, 0.18];
  const barnPass = [7.5, -17.5, 0.12];
  const farmExit = [7.5, -4.1, 0.12];
  await Promise.all([A, B].map((p) => go(p, farmExit, barnPass, gate, crossing)));
  await go(A, [-5.7, -29.5], [-5.7, -31.4]);
  await A.page.keyboard.press('KeyV');
  await face(A, [-0.8, 21, -32.6]);
  await capture(A, '01-marktplatz');
  t.check('beide laufen vom Hof zu den Gästen auf dem Marktplatz', true);

  await go(B, [6.5, -31.5], [5.3, -32.8]);
  await openPanel(B, 'fabius');
  await action(B, 'village.talk');
  await closePanel(B);
  t.check('Gast spricht Fabius am Fest an', true);

  await go(A, [0.45, -31.8, 0.16]);
  await openPanel(A, hedda);
  await action(A, 'village.talk');
  await action(A, 'village.quest.accept');
  await closePanel(A);
  t.check('Gastgeberin spricht Hedda an und übernimmt ihren Auftrag', true);

  // Die Platzmitte ist frei und lässt sich mittig über den Boden anvisieren.
  const before = (await records(A)).villageReputation;
  const attendees = await dbg(A, (d) => d.people().map(({ id }) => id));
  await face(A, [-1, 21.15, -33.5]);
  await capture(A, '02-festtafel');
  // G21: „Benutzen“ steckt die eigene oder Rosweths Blume an den Brunnen
  await face(A, [-0.5, 20, -32.5]);
  const use = await until(A, (d) => (d.use()?.kind === 'village.festival' ? d.use() : null), null, 3000);
  assert.match(use?.verb ?? '', /Blume an den Brunnen stecken$/);
  await A.page.keyboard.press('KeyQ');
  const me = await dbg(A, (d) => d.actorId), given = await until(A, (d) => d.records().villageFestival.blossom?.by?.[d.actorId]);
  assert.ok(await shared(A, B));
  const result = await Promise.all([records(A), records(B)]);
  for (const state of result) {
    assert.deepEqual(state.villageFestival.blossom, { year: 1, day, by: { [me]: given } });
    assert.deepEqual(state.villageReputation,
      Object.fromEntries(attendees.map((id) => [id, { value: (before[id]?.value ?? 0) + 1 }])));
  }
  stats.festRuf = result[0].villageReputation;
  t.check('der erste Beitrag schreibt allen zwölf Personen auf beiden Profilen genau einen Punkt gut', true);

  await go(B, [6.5, -31.5], crossing, [0.45, -29.5], [0.45, -31.8, 0.16]);
  await face(B, [-0.5, 20, -32.5]);
  assert.ok(await until(B, (d) => d.use()?.kind === 'village.festival', null, 3000));
  t.check('beide können die freie Platzmitte direkt anvisieren', true);
  await openPanel(B, hedda);
  const guestPanel = B.page.locator(WIN + ' ' + panel);
  assert.match(await guestPanel.textContent(), /hat schon etwas gebracht\. Es fehlt noch deine Blume am Brunnen/);
  await capture(B, '03-hedda-auftrag');
  t.check('Heddas Tafel sagt dem Gast, was zum Fest noch fehlt', true);

  const boards = await items(B, 'block.plank');
  const seeds = await items(B, 'item.seed.potato');
  const hostBoards = await items(A, 'block.plank');
  await action(B, 'village.quest.complete');
  assert.ok(await shared(A, B));
  assert.equal(await items(B, 'block.plank'), boards - 4);
  assert.equal(await items(B, 'item.seed.potato'), seeds + 3);
  assert.equal(await items(A, 'block.plank'), hostBoards);
  for (const p of [A, B]) {
    const after = await records(p);
    assert.equal(after.villageQuest.hedda.stage, 'completed');
    assert.equal(after.villageReputation.hedda.value, result[0].villageReputation.hedda.value + 4);
  }
  t.check('zweite Figur erfüllt Heddas gemeinsamen Auftrag und erhält die Belohnung einmal', true);
} catch (error) {
  t.check('Lauf ohne Abbruch', false, error.message);
  t.note(error.stack.replaceAll(ROOT, '.'));
  await Promise.all([A, B].map((p, i) => p?.page.screenshot({ path: path.join(run.dir, `abbruch-${i}.jpg`) }).catch(() => {})));
} finally {
  stats.sekunden = Math.round((performance.now() - start) / 1000);
  await Promise.all([A?.close(), B?.close()]);
  const failed = t.done([...(A?.logs ?? []), ...(B?.logs ?? [])]);
  fs.writeFileSync(path.join(run.dir, 'messwerte.json'), JSON.stringify(stats, null, 2) + '\n');
  fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), [
    `Aufruf: GLIMMER_ROOT=${WHERE} GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/3i-fest.mjs`,
    `Profile: ${profiles.join(', ')} · Node ${process.version} · ${process.platform} ${process.arch}`,
    ...t.lines, '',
  ].join('\n'));
  process.exitCode = failed ? 1 : 0;
}
