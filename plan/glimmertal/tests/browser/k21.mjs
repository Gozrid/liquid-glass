// k21 · Eine Welt aus 1.1 auf den Inhaltsstand der Korrekturen heben (technik.md 18), zwei Profile über WebRTC.
//   GLIMMER_URL=http://127.0.0.1:<port> python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k21.mjs
// 1 Einladungscode einer 1.1: Der Gast liest, dass beide aktualisieren müssen.
// 2 Kein Platz für die Sicherungskopie: Die Partie beginnt nicht, eine Tafel sagt warum, die Welt in der Datenbank bleibt Stand 5.
// 3 Platz da: Die Partie beginnt auf dem neuen Stand, beide Geräte gleich, bei der Gastgeberin liegt die Kopie „(vor dem Update)“.
// 4 Zweites Öffnen, Rollen getauscht: keine zweite Umstellung, keine zweite Kopie.
// 5 Ein Probeschritt, der eine Figur versetzt: Tafel statt Partie, keine Meldung „umgestellt“, die Welt bleibt Stand 5.
// 6 Die Gastgeberin sichert noch, der Gast geht: nichts umgestellt. Beim zweiten Versuch baut er, während sie sichert: Die Umstellung
//   ist trotzdem die erste Revision, und kein angenommener Block verschwindet.
//   Das erste Schreiben danach scheitert: Dann steht auch „umgestellt“ nirgends, das nächste holt es nach.
// 7 Die Kopie „(vor dem Update)“ öffnen: Sie heißt danach „(weitergespielt)“, jeder Name steht nur einmal in der Liste.
// Für 5 bis 7 liefert die Prüfung content-6/g6.js selbst aus.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BASE, PLAN, WHERE, assertServer, desktop, mod, openProfile, runDir, storeInstall, tally } from '../lib.mjs';
import { WIN, connect, dbg, sameLive, ses, stateIs, until, way } from './1i-licht-mess.mjs';
import { openSaved, panel, toMenu } from './2i-hof-hilfen.mjs';

await assertServer();
const { CONTENT } = await import(mod('glimmer/save/migrations.js'));
const { blockTable } = await import(mod('glimmer/content/catalog.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { settingOf } = await import(mod('glimmer/scene/setting.js'));
const { decodeWorld } = await import(mod('glimmer/save/codec.js'));
const run = runDir('k21');
const t = tally();
const profiles = [];
const portable = (text) => String(text).replaceAll(os.homedir(), '~');
const file = 'tal-weit-1.1.glimmertal.world';
const text = fs.readFileSync(path.join(PLAN, 'tests/fixtures/saves', file), 'utf8');
const source = decodeWorld(text, { blocks: blockTable(), validatePlace });
const shot = (p, label) => p.shot(path.join(run.dir, label + '.png'));

/** Vor der Seite: Mit window.__voll scheitert jedes Schreiben wie bei vollem Gerät (vergleiche 1i-speicher.mjs). */
const FULL = () => {
  const put = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (...a) {
    const r = put.apply(this, a), tx = this.transaction;
    if (window.__voll && tx.db.name === 'fableos-glimmer' && !tx.__voll) {
      tx.__voll = true;
      Object.defineProperty(tx, 'error', { value: new DOMException('Encountered full disk', 'QuotaExceededError') });
      queueMicrotask(() => { try { tx.abort(); } catch { /* schon beendet */ } });
    }
    return r;
  };
};
/** Seite neu laden und das installierte Glimmertal öffnen. */
const reopen = async (p) => { await desktop(p.page); await storeInstall(p.page); await p.page.locator(way('join')).waitFor(); };
const worlds = (p) => p.page.evaluate((w) => [...document.querySelectorAll(`${w} .glim-world[data-world]`)].map((el) => ({ id: el.dataset.world, name: el.querySelector('b')?.textContent ?? '' })), WIN);
const stored = (p) => ses(p, async (s) => { const c = await s.net.store.exportState(); return { rev: c.rev, content: c.records.world.info.content, edits: c.blockEdits.length }; });
const causes = (p, from, to) => ses(p, async (s, [a, b]) => (await s.net.store.deltas(a, b))?.map((d) => (typeof d.cause === 'string' ? d.cause : d.cause?.kind ?? 'aktion')) ?? null, [from, to]);

// ---------- Teile 5 bis 7: Probeschritt ----------
const EARLY = 'tal-frueh-1.1.glimmertal.world';
const earlyText = fs.readFileSync(path.join(PLAN, 'tests/fixtures/saves', EARLY), 'utf8');
const early = decodeWorld(earlyText, { blocks: blockTable(), validatePlace });
let step = null;                                       // Rumpf von run(ctx) oder null: die Datei der App
const serveStep = (p) => p.ctx.route('**/save/content-6/g6.js', (route) => (step === null ? route.continue()
  : route.fulfill({ contentType: 'text/javascript', body: `export default Object.freeze({ id: 'g6', needs: Object.freeze([]), run(ctx) { ${step} } });` })));
/** Zwei freie Zellen auf festem Boden in Reichweite des Gasts (Platz 2). */
function besideGuest() {
  const blocks = blockTable();
  const world = createWorld({ meta: early, places: settingOf(early).places, blocks, edits: early.blockEdits });
  const own = new Set(early.blockEdits.map(({ pos }) => pos.join()));
  const people = Object.values(early.actors);
  const [x, y, z] = people.find((a) => a.slot === 2).pos.map(Math.floor);
  const cells = [];
  for (let dx = -2; dx <= 2; dx += 1) for (let dz = -2; dz <= 2; dz += 1) {
    const at = [x + dx, y, z + dz];
    const solid = blocks.list[blocks.index[world.getBlock(at[0], y - 1, at[2])]].solid;
    if (solid && world.getBlock(...at) === 'block.air' && !own.has(at.join()) && people.every((a) => Math.hypot(a.pos[0] - at[0] - 0.5, a.pos[2] - at[2] - 0.5) > 1.2)) cells.push(at);
  }
  assert.ok(cells.length >= 2, 'freie Zellen neben dem Gast');
  return cells;
}
/** Die nächste Sicherungskopie der Gastgeberin wartet, bis release() sie freigibt. Erst in der Lobby rufen. */
const holdBackup = (p) => ses(p, (s) => {
  const { store } = s.net, backup = store.backup;
  window.__sichert = false;
  const gate = new Promise((resolve) => { window.__weiter = resolve; });
  store.backup = async () => { window.__sichert = true; await gate; store.backup = backup; return backup.call(store); };
  return true;
});
/** Das nächste Schreiben eines Schnappschusses scheitert. Ab jetzt merkt sich die Seite, ob irgendwo „umgestellt“ stand. */
const failPut = (p) => ses(p, (s) => {
  const { store } = s.net, put = store.put;
  store.put = async () => { store.put = put; window.__gescheitert = true; throw Object.assign(new Error('Probe: Schreiben scheitert'), { code: 'write' }); };
  window.__umgestellt = false;
  new MutationObserver(() => { if (/auf die neue Fassung umgestellt/.test(document.body.textContent)) window.__umgestellt = true; })
    .observe(document.body, { subtree: true, childList: true, characterData: true });
  return true;
});
const saving = (p) => p.page.waitForFunction(() => window.__sichert === true, null, { timeout: 20000 });
const release = (p) => p.page.evaluate(() => { window.__weiter(); });
/** Die Liste im Startmenü kommt nach dem Schließen der Welt: warten, bis sie diese Zeile zeigt. */
const listed = (p, what) => p.page.locator(`${WIN} .glim-world${what}`).waitFor();
const names = async (p) => (await worlds(p)).map((w) => w.name);
const unique = (list) => new Set(list).size === list.length;

async function join(host, guest) {
  await openSaved(host, source.worldId);
  assert.ok(await stateIs(host, 'lobby'), 'Lobby der Gastgeberin');
  const before = await stored(host);
  await guest.page.click(way('join'));
  return { before, joined: await connect(host, guest) };
}

try {
  const [a, b] = await Promise.all(['a', 'b'].map(async (name) => {
    const p = await openProfile(`k21-${run.id}-${name}`, { fresh: true, headless: true, init: { content: `(${FULL})()` } });
    profiles.push(p);
    p.page.setDefaultTimeout(12000);
    await desktop(p.page);
    assert.ok(await storeInstall(p.page));
    return p;
  }));

  // 1 · Code aus 1.1
  await b.page.click(way('join'));
  await b.page.fill(`${WIN} .glim-lobby textarea[data-field="invite"]`, 'GLIM10-E-abcd1234-dAAAAAAAAAAAAAAAAAAAA=');
  await b.page.click(`${WIN} .glim-lobby button[data-act="join"]`);
  const refused = await b.page.locator(`${WIN} .glim-lobby`).filter({ hasText: 'Aktualisiert beide Glimmertal im App Store' }).waitFor({ timeout: 6000 }).then(() => true, () => false);
  t.check('Einladungscode aus 1.1: Meldung nennt die andere Fassung und den App Store', refused);
  await shot(b, '1-code-aus-1.1');
  await reopen(b);

  // 2 · Kein Platz für die Kopie
  await a.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: file, mimeType: 'application/json', buffer: Buffer.from(text) });
  await a.page.locator(`${WIN} .glim-world[data-world="${source.worldId}"]`).waitFor();
  const count = (await worlds(a)).length;
  await openSaved(a, source.worldId);
  assert.ok(await stateIs(a, 'lobby'));
  await a.page.evaluate(() => { window.__voll = true; });
  await b.page.click(way('join'));
  await connect(a, b).catch(() => null);
  const board = a.page.locator(`${WIN} .glim-panel`).filter({ hasText: 'Diese Welt ist noch nicht umgestellt' });
  const shown = await board.waitFor({ timeout: 15000 }).then(() => true, () => false);
  t.check('ohne Platz für die Kopie beginnt keine Partie, die Tafel nennt den Grund', shown && /kein Platz/.test(await board.innerText()) && /nichts geändert/.test(await board.innerText()));
  await shot(a, '2-kein-platz');
  await shot(b, '2-kein-platz-gast');
  await a.page.evaluate(() => { window.__voll = false; });
  for (const p of [a, b]) await reopen(p);
  t.check('danach liegt dieselbe eine Welt in der Liste, keine halbe Kopie', (await worlds(a)).length === count, JSON.stringify(await worlds(a)));

  // 3 · Umstellung mit Kopie
  const first = await join(a, b);
  t.check('die Welt steht noch auf Inhaltsstand 5, alle Bauten da', first.before.content === 5 && first.before.rev === source.rev && first.before.edits === source.blockEdits.length, JSON.stringify(first.before));
  assert.ok(first.joined.ok, 'verbunden');
  for (const p of [a, b]) assert.ok(await until(p, (d, c) => d.sim.readState().records.world.info.content === c, CONTENT, 15000), 'Inhaltsstand');
  const said = await a.page.locator(WIN).filter({ hasText: 'vor dem Update' }).waitFor({ timeout: 6000 }).then(() => true, () => false);
  await shot(a, '3-umgestellt');
  const head = await sameLive(a, b, 14000);
  const lost = await Promise.all([a, b].map((p) => dbg(p, (d, edits) => edits.filter(([pos, id]) => d.block(...pos) !== id).length, source.blockEdits.map((e) => [e.pos, e.blockId]))));
  const list = await causes(a, source.rev, head.rev);
  t.check(`beide Geräte auf Inhaltsstand ${CONTENT}, gleicher Fingerabdruck, genau eine Umstellung als erste Revision`, !!head && list?.[0] === 'sys.content' && list.filter((c) => c === 'sys.content').length === 1, JSON.stringify(list));
  t.check('eigene Bauten auf beiden Geräten Block für Block gleich', lost.every((n) => n === 0), String(lost));
  t.check('die Gastgeberin liest, wo der Stand von vorher liegt', said);
  await toMenu(b);
  await toMenu(a);
  await a.page.locator(`${WIN} .glim-world[data-world^="v-"]`).waitFor();
  const [la, lb] = [await worlds(a), await worlds(b)];
  t.check('Kopie „(vor dem Update)“ einmal bei der Gastgeberin, beim Gast keine', la.filter((w) => w.id.startsWith('v-') && /vor dem Update/.test(w.name)).length === 1 && !lb.some((w) => w.id.startsWith('v-')), JSON.stringify({ la, lb }));
  await shot(a, '3-startmenue');

  // 4 · Rollen getauscht
  const second = await join(b, a);
  assert.ok(second.joined.ok, 'zweites Mal verbunden');
  const again = await sameLive(b, a, 14000);
  const later = await causes(b, second.before.rev, again.rev);
  t.check('zweites Öffnen: gespeichert auf dem neuen Stand, keine zweite Umstellung', second.before.content === CONTENT && Array.isArray(later) && !later.includes('sys.content'), JSON.stringify({ before: second.before, later }));
  await toMenu(a);
  await toMenu(b);
  t.check('und keine zweite Kopie', (await worlds(a)).filter((w) => w.id.startsWith('v-')).length === 1 && !(await worlds(b)).some((w) => w.id.startsWith('v-')));

  // 5 · Ein Schritt, den die Partie nicht annähme
  for (const p of [a, b]) await serveStep(p);
  step = "const [id, v] = Object.entries(ctx.state.actors)[0]; return { records: [{ collection: 'actors', id, value: { ...v, pos: [v.pos[0], v.pos[1] + 1, v.pos[2]] } }] };";
  for (const p of [a, b]) await reopen(p);
  await a.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: EARLY, mimeType: 'application/json', buffer: Buffer.from(earlyText) });
  await a.page.locator(`${WIN} .glim-world[data-world="${early.worldId}"]`).waitFor();
  await openSaved(a, early.worldId);
  assert.ok(await stateIs(a, 'lobby'));
  await b.page.click(way('join'));
  const said5 = a.page.locator(WIN).filter({ hasText: 'auf die neue Fassung umgestellt' }).waitFor({ timeout: 15000 }).then(() => true, () => false);
  connect(a, b).catch(() => null);
  const failed = await a.page.locator(`${WIN} .glim-panel`).filter({ hasText: 'Diese Welt ist noch nicht umgestellt' }).waitFor({ timeout: 15000 }).then(() => true, () => false);
  t.check('ein Schritt, der eine Figur versetzt: Tafel statt Partie und keine Meldung „umgestellt“', failed && !await said5);
  await shot(a, '5-probe-gescheitert');

  // 6 · Der Gast geht, während die Gastgeberin sichert, und baut beim nächsten Mal in dieser Zeit
  const [taken, free] = besideGuest();
  step = `const at = ${JSON.stringify(taken)}; return ctx.edited(...at) ? null : { blocks: [{ pos: at, blockId: 'block.lantern' }] };`;
  for (const p of [a, b]) await reopen(p);
  const open = async (id) => { await openSaved(a, id); assert.ok(await stateIs(a, 'lobby')); await b.page.click(way('join')); };
  await open(early.worldId);
  t.check('nach dem gescheiterten Versuch steht die Welt unverändert auf Stand 5', JSON.stringify(await stored(a)) === JSON.stringify({ rev: early.rev, content: 5, edits: early.blockEdits.length }), JSON.stringify(await stored(a)));
  await holdBackup(a);
  connect(a, b).catch(() => null);
  await saving(a);
  assert.ok(await stateIs(b, 'playing'), 'der Gast spielt schon');
  await toMenu(b);
  assert.ok(await stateIs(a, 'paused'), 'die Gastgeberin erfährt es');
  await release(a);
  await a.page.waitForTimeout(1500);
  const left = await stored(a);
  t.check('der Gast geht mitten in der Sicherung: nichts umgestellt, keine Partie', left.content === 5 && left.rev === early.rev && !await ses(a, (s) => !!s.net.play), JSON.stringify(left));
  await a.page.locator(panel('menu')).click();
  assert.ok(await stateIs(a, 'menu'));

  await open(early.worldId);
  await holdBackup(a);
  await failPut(a);
  const joining = connect(a, b);
  await saving(a);
  assert.ok(await stateIs(b, 'playing'), 'der Gast spielt schon');
  assert.ok(await until(b, (d) => d.running()), 'die Partie des Gasts läuft');
  const item = await dbg(b, (d) => d.bar().find((id) => id?.startsWith('block.') && id !== 'block.lantern' && (d.items()[id] ?? 0) >= 2 && d.blocks.list[d.blocks.index[id]]?.solid));
  assert.ok(item, 'der Gast hat Material');
  for (const pos of [taken, free]) await dbg(b, (d, [pos, blockId]) => d.request('block.set', { pos, blockId }), [pos, item]);
  await b.page.waitForTimeout(700);
  await release(a);
  assert.ok((await joining).ok, 'verbunden');
  await until(b, (d) => !d.pending());
  const built = await sameLive(a, b, 14000);
  assert.ok(built, 'beide Geräte gleich');
  const deltas = await ses(a, (s, [from, to]) => s.net.store.deltas(from, to), [early.rev, built.rev]);
  const accepted = deltas.filter((d) => typeof d.cause === 'object').flatMap((d) => d.blocks);
  const gone = (await Promise.all([a, b].map((p) => dbg(p, (d, list) => list.filter(({ pos, blockId }) => d.block(...pos) !== blockId), accepted)))).flat();
  const told = await a.page.evaluate(() => [window.__gescheitert, window.__umgestellt]);
  t.check('das Schreiben nach der Umstellung scheitert: keine Meldung „umgestellt“', told[0] === true && told[1] === false, String(told));
  t.check('Umstellung ist die erste Revision, auch wenn der Gast vorher gebaut hat', deltas[0]?.cause === 'sys.content' && deltas.filter((d) => d.cause === 'sys.content').length === 1, JSON.stringify(deltas.slice(0, 3).map((d) => d.cause)));
  t.check('kein angenommener Block des Gasts verschwindet, der freie Platz ist bebaut', accepted.some(({ pos }) => pos.join() === free.join()) && gone.length === 0, JSON.stringify({ accepted, gone }));
  t.check('der Schritt hat gewirkt, beide Geräte gleich', (await Promise.all([a, b].map((p) => dbg(p, (d, at) => d.block(...at), taken)))).every((id) => id === 'block.lantern'));
  await toMenu(b);
  await toMenu(a);
  await listed(a, '[data-world^="v-"]:has-text("Früher Abend")');
  const copy = (await worlds(a)).filter((w) => w.name === 'Früher Abend (vor dem Update)');
  t.check('trotz drei Versuchen genau eine Kopie', copy.length === 1 && unique(await names(a)), JSON.stringify(await worlds(a)));

  // 7 · Die Kopie selbst weiterspielen
  await open(copy[0].id);
  assert.ok((await connect(a, b)).ok, 'Kopie geöffnet');
  const renamed = await a.page.locator(WIN).filter({ hasText: 'heißt jetzt „Früher Abend (weitergespielt)“' }).waitFor({ timeout: 6000 }).then(() => true, () => false);
  await shot(a, '7-kopie-weitergespielt');
  assert.ok(await sameLive(a, b, 14000), 'beide Geräte gleich');
  await toMenu(b);
  await toMenu(a);
  for (const p of [a, b]) await listed(p, `[data-world="${copy[0].id}"]`);
  const [na, nb] = [await worlds(a), await worlds(b)];
  await shot(a, '7-startmenue');
  t.check('die weitergespielte Kopie heißt auf beiden Geräten anders, die neue Sicherung ist erkennbar, kein Name doppelt', renamed
    && [na, nb].every((l) => l.find((w) => w.id === copy[0].id)?.name === 'Früher Abend (weitergespielt)' && unique(l.map((w) => w.name)))
    && na.filter((w) => /^Früher Abend \(vor dem Update/.test(w.name)).length === 1, JSON.stringify({ na, nb }));
} catch (error) {
  t.check(portable(error.stack ?? error.message), false);
  for (const [i, p] of profiles.entries()) await shot(p, `fehler-${i}`).catch(() => {});
} finally {
  const failures = t.done(profiles.flatMap((p) => p.logs).map(portable).filter((l) => !/Welt starten Error: (Vor der Umstellung ließ sich keine Kopie anlegen|Die Welt ließ sich nicht umstellen)|Speicher Error: Probe: Schreiben scheitert/.test(l)));   // Teile 2, 5 und 6 lösen sie aus
  fs.writeFileSync(path.join(run.dir, 'BERICHT.md'), `# k21 · Umstellung einer Welt aus 1.1\n\nLauf ${run.id} · ${WHERE} · ${BASE}\n\n\`\`\`text\n${t.lines.join('\n')}\n\`\`\`\n`);
  await Promise.all(profiles.map((p) => p.ctx.close().catch(() => {})));
  process.exitCode = failures ? 1 : 0;
}
