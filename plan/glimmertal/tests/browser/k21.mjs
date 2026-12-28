// k21 · Eine Welt aus 1.1 auf den Inhaltsstand der Korrekturen heben (technik.md 18), zwei Profile über WebRTC.
//   GLIMMER_URL=http://127.0.0.1:<port> python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k21.mjs
// 1 Einladungscode einer 1.1: Der Gast liest, dass beide aktualisieren müssen.
// 2 Kein Platz für die Sicherungskopie: Die Partie beginnt nicht, eine Tafel sagt warum, die Welt in der Datenbank bleibt Stand 5.
// 3 Platz da: Die Partie beginnt auf dem neuen Stand, beide Geräte gleich, bei der Gastgeberin liegt die Kopie „(vor dem Update)“.
// 4 Zweites Öffnen, Rollen getauscht: keine zweite Umstellung, keine zweite Kopie.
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
} catch (error) {
  t.check(portable(error.stack ?? error.message), false);
  for (const [i, p] of profiles.entries()) await shot(p, `fehler-${i}`).catch(() => {});
} finally {
  const failures = t.done(profiles.flatMap((p) => p.logs).map(portable).filter((l) => !/Welt starten Error: Vor der Umstellung ließ sich keine Kopie anlegen/.test(l)));   // Teil 2 löst sie aus
  fs.writeFileSync(path.join(run.dir, 'BERICHT.md'), `# k21 · Umstellung einer Welt aus 1.1\n\nLauf ${run.id} · ${WHERE} · ${BASE}\n\n\`\`\`text\n${t.lines.join('\n')}\n\`\`\`\n`);
  await Promise.all(profiles.map((p) => p.ctx.close().catch(() => {})));
  process.exitCode = failures ? 1 : 0;
}
