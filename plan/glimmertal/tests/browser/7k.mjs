// 7k.mjs — Glimmertal 7K: Gefahr und Kampf im Browser mit zwei Profilen (Gastgeberin und Gast in getrennten Kontexten).
//   GLIMMER_URL=http://127.0.0.1:8034 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/7k.mjs
// Seite: browser/pages/7k.html (?rolle=gast für den Gast). Der Lauf reicht den Stand und jede Revision der Gastgeberin an den
// Gast weiter und vergleicht beide Stände. Abläufe: eine Nacht mit Schatten, ein Treffer, Umschalten auf „Friedlich“, ein
// Fall mit Wiederbeleben, ein Fall mit Aufwachen zu Hause, Höhlenschatten im Stollen, alle Wesen in einer Reihe, der
// Wurzelwächter als Figur (Kampf und Rätsel). Bilder beider Profile im Laufordner.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BASE, assertServer, launch, openContext, runDir, tally } from '../lib.mjs';

await assertServer();
const run = runDir('7k');
const checks = tally();
const logs = [];
const notes = {};
let failure;
const browser = await launch({ headless: true });
const url = BASE + '/plan/glimmertal/tests/browser/pages/7k.html';
const host = await openContext(browser, { tag: 'Gastgeberin · ', width: 1100, height: 900 });
const guest = await openContext(browser, { tag: 'Gast · ', width: 1100, height: 900 });
const H = host.page, G = guest.page;

const relay = async (n) => {
  const { tick, deltas } = await H.evaluate((k) => window.k7.steps(k), n);
  await G.evaluate(([d, t]) => window.k7.apply(d, t), [deltas, tick]);
  return deltas;
};
const act = async (slot, kind, payload) => {
  const out = await H.evaluate(([s, k, p]) => window.k7.act(s, k, p), [slot, kind, payload]);
  if (out.delta) await G.evaluate(([d, t]) => window.k7.apply(d, t), [[out.delta], await H.evaluate(() => window.k7.tick())]);
  return out.result;
};
const begin = async (name, peaceful = false) => {
  const text = await H.evaluate(([n, p]) => window.k7.init(n, p), [name, peaceful]);
  await G.evaluate((t) => window.k7.load(t), text);
};
const state = (page) => page.evaluate(() => window.k7.state());
async function same(label) {
  const [a, b] = [await state(H), await state(G)];
  assert.deepEqual(b, a, label + ': Gast und Gastgeberin gleich');
  return a;
}
async function shot(page, name, aim) {
  await page.evaluate((what) => window.k7.aim(what), aim);
  await page.waitForFunction(() => {
    const stats = window.k7?.stats();
    return stats?.triangles > 0 && !stats.queued && !stats.pendingJobs && !stats.inFlight;
  }, null, { timeout: 60000 });
  await page.waitForTimeout(500);
  await page.locator('#stage').screenshot({ path: join(run.dir, name + '.png') });
}
const count = (s, name) => Object.keys(s.records[name] ?? {}).length;

try {
  await H.goto(url);
  await G.goto(url + '?rolle=gast');
  await H.waitForFunction(() => window.k7);
  await G.waitForFunction(() => window.k7);

  // ---- eine Nacht mit Schatten ----
  await begin('wiese');
  let steps = 0, s = await same('Beginn');
  while (count(s, 'creature') === 0 && steps < 2400) { await relay(40); steps += 40; s = await state(H); }
  assert.ok(count(s, 'creature') > 0, 'ein Schatten erscheint');
  notes.firstShadowSeconds = steps * 0.05;
  s = await same('Nacht');
  assert.deepEqual(await G.evaluate(() => window.k7.creatures()), await H.evaluate(() => window.k7.creatures()), 'Wesen an derselben Stelle');
  await shot(H, 'nacht-gastgeberin', 'creature');
  await shot(G, 'nacht-gast', 'creature');
  checks.check(`Nacht auf der Wiese: erster Schatten nach ${notes.firstShadowSeconds} s, auf beiden Geräten gleich`, true);

  // ---- ein Treffer mit dem Wanderstab ----
  let near = null;
  for (let i = 0; i < 600; i++) {
    near = await H.evaluate(() => window.k7.nearest(1));
    if (near && near.d <= 3) break;
    await relay(2);
  }
  assert.ok(near && near.d <= 3, 'ein Schatten kommt in Reichweite');
  const before = await state(H);
  const hit = await act(1, 'combat.hit', { creatureId: near.id, weapon: 'item.weapon.staff' });
  assert.equal(hit.accepted, true, hit.reason);
  s = await same('Treffer');
  const kraft = (st, id) => st.records.energy?.[id]?.value ?? 100;
  assert.equal(kraft(s, 'p-eins'), kraft(before, 'p-eins') - 1, 'Stab kostet 1 Kraft');
  notes.hit = { creature: near.id, distance: +near.d.toFixed(2), hpAfter: s.records.creature?.[near.id]?.hp ?? 0 };
  await shot(H, 'treffer', 'creature');
  checks.check(`Treffer mit dem Stab auf ${near.id} aus ${near.d.toFixed(2)} Blöcken, Kraft −1, Stand gleich`, true);

  // ---- Umschalten auf „Friedlich“ ----
  const calm = await act(2, 'story.peaceful', { enabled: true });
  assert.equal(calm.accepted, true, calm.reason);
  await relay(41);
  s = await same('Friedlich');
  assert.equal(count(s, 'creature'), 0, 'alle Wesen vergangen');
  const quiet = await relay(400);
  assert.equal(quiet.filter((d) => d.cause === 'sys.creatures').length, 0, 'keine Revision der Wesen');
  await shot(H, 'friedlich', null);
  checks.check('„Friedlich“ mitten in der Nacht: Wesen vergehen sofort, danach keine Revision der Wesen', true);

  // ---- Fall mit Wiederbeleben ----
  await begin('fall');
  await relay(41);
  s = await same('Fall');
  assert.ok(s.records.fight['p-eins'].down, 'Figur 1 gefallen');
  const inv = structuredClone(s.records.inventory);
  await shot(G, 'fall-gast', 'creature');
  assert.equal((await act(1, 'combat.wake', {})).reason, 'not_ready');
  const revive = await act(2, 'thread.revive', { actorId: 'p-eins' });
  assert.equal(revive.accepted, true, revive.reason);
  s = await same('Wiederbelebt');
  assert.equal(s.records.fight['p-eins'].down, undefined);
  assert.deepEqual(s.records.inventory, inv, 'keine Gegenstände verloren');
  checks.check('Fall durch eine Berührung, Wiederbeleben mit dem Glimmerfaden durch Figur 2, Bestand unverändert', true);

  // ---- Fall mit Aufwachen zu Hause ----
  await begin('fall');
  await relay(41);
  s = await state(H);
  assert.ok(s.records.fight['p-eins'].down);
  await relay(600);
  const wake = await act(1, 'combat.wake', {});
  assert.equal(wake.accepted, true, wake.reason);
  s = await same('Aufgewacht');
  assert.deepEqual(s.actors['p-eins'].pos, [-2.5, 20, -2.5], 'am Startplatz des Hofs');
  notes.wake = { pos: s.actors['p-eins'].pos, kraft: kraft(s, 'p-eins') };
  await shot(H, 'aufgewacht', null);
  checks.check(`Nach der Frist zu Hause aufgewacht (${s.actors['p-eins'].pos.join(', ')}), Kraft ${kraft(s, 'p-eins')}`, true);

  // ---- Höhlenschatten im Stollen ----
  await begin('stollen');
  steps = 0;
  s = await state(H);
  while (count(s, 'creature') === 0 && steps < 2400) { await relay(40); steps += 40; s = await state(H); }
  assert.ok(Object.values(s.records.creature ?? {}).some((c) => c.cave), 'Höhlenschatten am Tag');
  await relay(20);
  await same('Stollen');
  await shot(H, 'stollen', 'creature');
  checks.check(`Stollen am Mittag: Höhlenschatten nach ${steps * 0.05} s`, true);

  // ---- alle Wesen in einer Reihe (Erkennbarkeit) ----
  await begin('galerie');
  await same('Galerie');
  await shot(H, 'galerie', 'creatures');
  checks.check('Alle sieben Wesen in einer Reihe in der Dämmerung', true);

  // ---- Wächter als Figur: Kampf und Rätsel ----
  await begin('waechter');
  assert.equal((await H.evaluate(() => window.k7.guardians())).length, 1);
  await shot(H, 'waechter', 'guardian');
  // W2: Er holt aus, danach liegt sein Licht frei, und es zählt nur der Schlag der Figur, die er nicht ansieht
  const slotOf = async (id) => (await state(H)).actors[id].slot, look = () => H.evaluate(() => window.k7.guardians()[0] ?? null);
  const phase = async (want) => { for (let n = 0; n < 60; n++) { const g = await look(); if (!g || g.phase === want) return g; await relay(5); } throw new Error(`Phase ${want} kommt nicht`); };
  await phase('warn');
  await relay(20);
  await shot(H, 'waechter-holt-aus', 'guardian');
  for (let n = 0, first = true; n < 12 && await phase('offen'); n++) {
    const g = await look(), target = await slotOf(g.target), strike = await H.evaluate(() => window.k7.strike());
    if (first) {
      await shot(G, 'waechter-offen', 'guardian');
      assert.equal((await act(target, strike.kind, strike.payload)).reason, 'not_ready', 'die Zielfigur kann nicht treffen');
      first = false;
    }
    for (let k = 0; k < 6 && (await look())?.start === g.start; k++) {
      const r = await act(3 - target, strike.kind, strike.payload);
      assert.equal(r.accepted, true, r.reason);
      await relay(17);
    }
  }
  s = await same('Wächter');
  assert.ok(s.records.story.altwald.done.includes('waechter'));
  assert.equal((await H.evaluate(() => window.k7.guardians())).length, 0);
  const fought = s.records.story.altwald;
  await begin('waechter', true);
  await shot(G, 'waechter-friedlich', 'guardian');
  assert.equal(await H.evaluate(() => window.k7.strike()), null);
  for (const slot of [1, 2]) {
    const r = await act(slot, 'story.agree', { chapterId: 'altwald', stepId: 'waechter', purpose: 'riddle', choice: 'verbinden' });
    assert.equal(r.accepted, true, r.reason);
  }
  await act(1, 'thread.hold', { target: (await look()).pos });
  await relay(150);
  s = await same('Rätsel');
  assert.deepEqual(s.records.story.altwald, fought, 'Kampf und Rätsel enden gleich');
  checks.check('Wurzelwächter steht als Figur: drei Runden oder das Rätsel mit Faden, derselbe Fortschritt', true);
  writeFileSync(join(run.dir, 'messwerte.json'), JSON.stringify(notes, null, 2) + '\n');
} catch (error) {
  failure = error;
  checks.check('Ablauf', false, error.message.slice(0, 300));
} finally {
  logs.push(...host.logs, ...guest.logs);
  await host.close();
  await guest.close();
  await browser.close();
  const failures = checks.done(logs);
  writeFileSync(join(run.dir, 'browser.txt'), [
    'GLIMMER_URL=' + BASE + ' node plan/glimmertal/tests/browser/7k.mjs',
    'Node ' + process.version + ' · Chromium ' + browser.version() + ' · Headless · zwei Browserkontexte (Gastgeberin, Gast)',
    ...checks.lines, ...logs, ...(failure ? [failure.stack?.slice(0, 1500) ?? String(failure)] : []), '',
  ].join('\n'));
  if (failures || failure) process.exitCode = 1;
}
