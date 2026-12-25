// Zwei getrennte Store-Profile prüfen einen versetzten Eingang im Baumeister und im Koop.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, desktop, mod, openProfile, runDir, storeInstall, tally } from '../lib.mjs';
import { WIN, connect, dbg, frames, head, ses, stateIs, until, way } from './1i-licht-mess.mjs';
import { click, face, go, openSaved, panel, records, shared } from './2i-hof-hilfen.mjs';

await assertServer();

const { LINDHAIN_ORIGIN } = await import(mod('glimmer/content/places/lindhain.js'));
const { tickAt } = await import(mod('glimmer/sim/clock.js'));
const run = runDir('3i-dorf');
const t = tally();
const started = performance.now();
const stats = {};
const cornerA = [2, 8, 22];
const cornerB = [8, 8, 28];
const shift = [15, 0, 0];
const movedDoor = [-1, 20, -28];
const worldPos = (local) => LINDHAIN_ORIGIN.map((value, i) => value + local[i]);
const profiles = ['3i-dorf-a', '3i-dorf-b'];
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, name + '.jpg'), type: 'jpeg', quality: 74 });

const ed = (p, fn, arg) => p.page.evaluate(([src, value]) => {
  const d = document.querySelector('.win[data-app="glimmer"] .glim')._glimmer.session.editor.debug;
  return new Function('d', 'arg', `return (${src})(d, arg)`)(d, value);
}, [fn.toString(), arg]);

async function aimCorner(p, cell) {
  const target = await ed(p, async (d, [x, y, z]) => {
    const center = [x + 0.5, y + 0.5, z + 0.5];
    for (const [dx, dz] of [[-1.6, -1.6], [1.6, 1.6], [-1.6, 1.6], [1.6, -1.6]]) {
      d.setPose({
        pos: [center[0] + dx, center[1] + 1.4, center[2] + dz],
        yaw: Math.atan2(dx, dz),
        pitch: Math.atan2(-3.02, Math.hypot(dx, dz)),
      });
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if (d.target()?.hit.join() === [x, y, z].join()) return d.target().hit;
    }
    return d.target()?.hit;
  }, cell);
  assert.deepEqual(target, cell);
}

async function editAndWalk(p) {
  await p.page.click(way('build'));
  await p.page.locator(`${WIN} button[data-act="lindhain"]`).click({ timeout: 10000 });
  assert.equal(await stateIs(p, 'builder'), true);
  await p.page.waitForFunction(() => document.querySelector('.win[data-app="glimmer"] .glim')?._glimmer?.session?.editor?.debug?.isReady(), null, { timeout: 20000 });
  await ed(p, (d) => d.stage.canvas.focus());
  await p.page.keyboard.press('KeyF');
  await aimCorner(p, worldPos(cornerA));
  await p.page.keyboard.press('KeyQ');
  await aimCorner(p, worldPos(cornerB));
  await p.page.keyboard.press('KeyE');
  await p.page.keyboard.press('KeyH');
  await ed(p, (d) => d.look(0, -0.3));
  for (let i = 0; i < shift[0]; i++) await p.page.keyboard.press('KeyL');
  const selection = await ed(p, (d) => d.selection());
  assert.deepEqual(selection.box, { min: cornerA, max: [8, 13, 28] });
  assert.deepEqual(selection.shift, shift);
  await ed(p, (d) => d.setPose({ pos: [-9.5, 33, -39.5], yaw: Math.PI, pitch: -0.75 }));
  await frames(p, 8);
  await shot(p, '01-parzelle-vorschau');
  await p.page.keyboard.press('Enter');
  const door = await ed(p, (d) => d.draft.anchor('door.hedda'));
  assert.deepEqual(worldPos(door.pos), movedDoor);
  t.check('Baumeister versetzt Heddas Parzelle und Haustür mit einem Schritt', true, door.pos.join(', '));

  await ed(p, (d) => d.setPose({ pos: [-0.5, 21, -29.45], yaw: Math.PI, pitch: 0 }));
  await click(p, '.glim-ed [data-act="mode"]');
  await ed(p, (d) => d.stage.canvas.focus());
  await frames(p, 8);
  assert.equal(await ed(p, (d) => d.mode()), 'walk');
  await p.page.keyboard.down('KeyW');
  try {
    await p.page.waitForFunction(() => {
      const pose = document.querySelector('.win[data-app="glimmer"] .glim')._glimmer.session.editor.debug.pose();
      return pose.onGround && pose.pos[1] === 20 && pose.pos[2] > -27;
    }, null, { timeout: 5000 });
  } finally {
    await p.page.keyboard.up('KeyW');
  }
  stats.rundgang = await ed(p, (d) => d.pose());
  t.check('Rundgang geht ebenerdig durch die verschobene Haustür', true, JSON.stringify(stats.rundgang.pos));
  await shot(p, '02-rundgang-parzelle');
  await click(p, '.glim-ed [data-act="save"]');
  await p.page.locator(`${WIN} .glim-ed-state[data-state="saved"]`).waitFor();
  await click(p, '.glim-ed [data-act="test"]');
  assert.equal(await stateIs(p, 'lobby'), true);
}

async function join(host, guest) {
  await guest.page.click(way('join'));
  assert.equal(await stateIs(guest, 'lobby'), true);
  const c = await connect(host, guest);
  assert.equal(c.ok, true, JSON.stringify(c));
  return c;
}

const villageView = (p) => dbg(p, (d) => ({
  pos: d.me().pos,
  roof: d.block(-3, 24, -27),
  fence: d.block(1, 20, -29),
  anchors: Object.fromEntries(d.world.anchors().filter((a) => a.placeId === 'lindhain').map((a) => [a.id, a.pos])),
}));

const villagePanel = '[data-view="village"]:not([hidden])';
let A, B;
try {
  [A, B] = await Promise.all(profiles.map((name) => openProfile(name, { fresh: true })));
  await Promise.all([desktop(A.page), desktop(B.page)]);
  const installs = await Promise.all([storeInstall(A.page), storeInstall(B.page)]);
  assert.ok(installs.every(Boolean));
  await editAndWalk(A);
  stats.verbindung = await join(A, B);

  const views = await Promise.all([villageView(A), villageView(B)]);
  for (const [i, v] of views.entries()) {
    assert.equal(v.roof, 'block.roof');
    assert.equal(v.fence, 'block.fence');
    assert.deepEqual(v.anchors['door.hedda'], movedDoor);
    assert.deepEqual(v.pos.map(Math.floor), v.anchors[`spawn.${i + 1}`]);
  }
  assert.deepEqual(views[0].anchors, views[1].anchors);
  const initial = await shared(A, B);
  assert.ok(initial);
  t.check('Zwei Store-Profile starten in Lindhain und sehen den versetzten Entwurf', true, JSON.stringify(initial));
  await shot(B, '03-testwelt-gast');

  const day = await dbg(A, (d) => d.day());
  await dbg(A, (d, tick) => d.setClock(tick), tickAt(day, 19, 30));
  for (const p of [A, B]) {
    const hedda = await until(p, (d, cell) => {
      const person = d.people().find(({ id }) => id === 'hedda');
      return person?.pos.map(Math.floor).join() === cell.join() ? person : null;
    }, movedDoor);
    assert.ok(hedda, 'Hedda erreicht an beiden Geräten den neuen Türanker');
  }
  t.check('Hedda erreicht am Abend auf beiden Geräten die versetzte Haustür', true);
  await go(A, [5.5, -29.45], [-0.5, -29.45]);
  await openPerson(A, 'hedda');
  await click(A, villagePanel + ' [data-key="village.talk:"]');
  for (const p of [A, B]) {
    const reputation = await until(p, (d) => d.sim.readState().records.villageReputation?.hedda?.value);
    assert.equal(reputation, 1);
    const talked = await records(p);
    assert.equal(talked.villageDaily.hedda.talkDay, day);
    assert.ok(Object.values(talked.villageTalk).some(({ personId, text }) => personId === 'hedda' && text));
  }
  t.check('Gespräch über Fadenkreuz und Tafel erhöht Heddas gemeinsamen Ruf auf 1', true);
  await shot(A, '04-hedda-gespraech');
  await closeVillage(A);

  stats.einkauf = await buyAtVillage(A, B, day + 1);
  const stable = (r) => ({ ruf: r.villageReputation, gespraech: r.villageTalk, kasse: r.purse });
  const expected = stable(await records(A));
  const amount = (p) => dbg(p, (d, item) => d.items()[item] ?? 0, stats.einkauf.item);
  assert.deepEqual(stable(await records(B)), expected);
  assert.ok(await shared(A, B));
  await A.page.keyboard.press('Escape');
  await A.page.locator(panel('save')).click();
  await Promise.all([A, B].map((p) => p.page.locator(WIN + ' .glim-hud-save[data-state="both"]').waitFor({ timeout: 15000 })));
  const worldId = (await head(A)).worldId;
  t.check('Beide Profile bestätigen gemeinsames Sichern', true, worldId);
  // Die Morgenkarte des Gasts verbraucht eine Taste, bis sie sich schließt.
  await B.page.locator(WIN + ' [data-glim-summary]').waitFor({ state: 'hidden', timeout: 15000 });
  await B.page.keyboard.press('Escape');
  await B.page.locator(panel('resume')).click({ timeout: 5000 });
  t.check('Gastgerät öffnet nach dem Sichern das Spielmenü und setzt die Partie fort', true);
  await Promise.all([ses(A, (s) => s.settled()), ses(B, (s) => s.settled())]);
  await Promise.all([A.page.reload(), B.page.reload()]);
  const reopened = await Promise.all([storeInstall(A.page), storeInstall(B.page)]);
  assert.deepEqual(reopened, [false, false], 'Bereits installierte Apps werden wieder geöffnet');
  await openSaved(B, worldId);
  stats.rollenwechsel = await join(B, A);
  assert.deepEqual(stable(await records(B)), expected);
  assert.deepEqual(stable(await records(A)), expected);
  assert.equal(await amount(A), stats.einkauf.amount);
  for (const p of [A, B]) assert.deepEqual((await villageView(p)).anchors['door.hedda'], movedDoor);
  assert.ok(await shared(A, B));
  t.check('Ruf, Gespräch, Einkauf und neues Haus bleiben beim Gastgeberwechsel erhalten', true);
} catch (err) {
  t.check('Durchlauf abgeschlossen', false, err.stack || String(err));
  await Promise.all([A, B].map((p, i) => p && shot(p, `abbruch-${i}`).catch(() => {})));
} finally {
  stats.sekunden = Math.round((performance.now() - started) / 1000);
  const logs = [A, B].flatMap((p) => p?.logs ?? []);
  await Promise.all([A?.close(), B?.close()]);
  fs.writeFileSync(path.join(run.dir, 'messwerte.json'), JSON.stringify(stats, null, 2) + '\n');
  const failed = t.done(logs);
  fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), [
    `Aufruf: GLIMMER_ROOT=${WHERE} GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/3i-dorf.mjs`,
    `Profile: ${profiles.join(', ')} (dauerhaft, frisch angelegt)`,
    `Node ${process.version} · ${new Date().toISOString()} · ${stats.sekunden} s`,
    ...t.lines,
    '',
  ].join('\n'));
  console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
  process.exitCode = failed ? 1 : 0;
}

async function openPerson(p, id) {
  const pos = await dbg(p, (d, id) => d.people().find((person) => person.id === id)?.pos, id);
  assert.ok(pos, `${id} ist anwesend`);
  await face(p, [pos[0], pos[1] + 1.05, pos[2]]);
  assert.ok(await until(p, (d, id) => {
    const u = d.use();
    return u?.panel === 'village' && u.personId === id;
  }, id), `Fadenkreuz auf ${id}`);
  await p.page.keyboard.press('KeyQ');
  assert.ok(await until(p, (d, id) => d.panel()?.kind === 'village' && d.panel().personId === id, id));
}

async function closeVillage(p) {
  await p.page.keyboard.press('Escape');
  await p.page.locator(WIN + ' ' + villagePanel).waitFor({ state: 'hidden', timeout: 5000 });
}

async function buyAtVillage(host, guest, day) {
  await dbg(host, (d, tick) => d.setClock(tick), tickAt(day, 9, 30));
  const station = [-15, 20, -32];
  assert.ok(await until(host, (d, cell) => {
    const person = d.people().find(({ id }) => id === 'rosweth');
    return person?.pos.map(Math.floor).join() === cell.join() ? person : null;
  }, station), 'Rosweth erreicht die Gärtnerei');
  await go(host, [-0.5, -32.5], [-12.5, -32.5]);
  await openPerson(host, 'rosweth');
  const item = 'item.seed.carrot';
  const coins = await dbg(host, (d) => d.coins());
  const before = await dbg(host, (d, id) => d.items()[id] ?? 0, item);
  await click(host, villagePanel + ' [data-key="buy"]');
  await click(host, villagePanel + ' [data-key="shop.buy:item.seed.carrot"]');
  await click(host, villagePanel + ' [data-act="trade"]');
  const currentCoins = await until(host, (d, prior) => d.coins() < prior ? d.coins() : null, coins);
  assert.ok(typeof currentCoins === 'number' && currentCoins < coins);
  assert.equal(await dbg(host, (d, id) => d.items()[id] ?? 0, item), before + 1);
  assert.ok(await until(guest, (d, want) => d.coins() === want, currentCoins));
  t.check('Rosweth verkauft eine Möhrensaat, beide Profile sehen dieselbe Kasse', true, `${coins} → ${currentCoins}`);
  await shot(host, '05-rosweth-einkauf');
  await closeVillage(host);
  return { item, coinsBefore: coins, coinsAfter: currentCoins, amount: before + 1 };
}
