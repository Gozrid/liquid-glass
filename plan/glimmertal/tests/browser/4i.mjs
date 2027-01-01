// Abnahme im Store: zwei Chromium-Profile, zwei Rollen und eine wirkliche WebRTC-Partie.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, desktop, inRegistry, mod, openProfile, runDir, storeInstall, tally } from '../lib.mjs';
import { WIN, connect, dbg, frames, handFree, sameLive, ses, stateIs, until, walkTo, way } from './1i-licht-mess.mjs';
import { face, openSaved, panel, records, slot } from './2i-hof-hilfen.mjs';
import { calmDown } from './waechter-hilfen.mjs';
import { deed, evening, visit } from './dorf-hilfen.mjs';
import { go } from './7q-hilfen.mjs';
const { VERSIONS } = await import(mod('glimmer/versions.js'));

await assertServer();
const run = runDir('4i-store');
const checks = tally();
const profiles = [];
const metrics = { address: BASE, checkout: WHERE, node: process.version, platform: process.platform, connections: [], saved: [] };
const windowNode = (p, selector) => p.page.locator(`${WIN} ${selector}`);
const journal = '[data-view="journal"][data-open="true"]';
const command = (p, key) => windowNode(p, `${journal} [data-key="${key}"]`);
const stone = [-20, 20, 1];
const destination = [-22, 20, 2];
const wall = 'block.stone';
const plank = 'block.plank';
const customBridge = [-26, -27, -28].map((x) => [x, 19, 1]);
const form = [[-38, 20, -3], [-36, 20, -3]];
const shot = (p, label) => p.shot(path.join(run.dir, `${label}.png`));

async function setup(name) {
  const profile = await openProfile(`4i-${run.id}-${name}`, { fresh: true, width: 1440, height: 900, headless: true });
  profiles.push(profile);
  profile.page.setDefaultTimeout(9000);
  await desktop(profile.page);
  assert.ok(await storeInstall(profile.page));
  assert.equal(await inRegistry(profile.page, (r) => r.info('glimmer').v), VERSIONS.app);
  metrics.chromium = profile.ctx.browser().version();
  return profile;
}

function check(label, actual, expected = true) {
  checks.check(label, JSON.stringify(actual) === JSON.stringify(expected));
  assert.deepEqual(actual, expected, label);
}

async function pair(host, guest) {
  await guest.page.locator(way('join')).click();
  const result = await connect(host, guest);
  assert.ok(result.ok, 'beide Profile erreichen playing über die Lobby');
  metrics.connections.push(result.ms);
}

async function saved(host, other) {
  await handFree(host);
  await host.page.keyboard.press('Escape');
  await host.page.locator(panel('save')).click();
  await host.page.waitForFunction(() => document.querySelector('.glim')._glimmer.session.net?.saved === 'both');
  const current = await sameLive(host, other);
  assert.ok(current, 'beide Geräte haben denselben bestätigten Kopf');
  metrics.saved.push(current);
  return current;
}

async function leaveToMenu(p) {
  const menu = p.page.locator(panel('menu'));
  for (let attempt = 0; attempt < 3 && !await menu.isVisible(); attempt++) {
    if (await stateIs(p, 'playing', 300)) await p.page.keyboard.press('Escape');
    // Die Eingabe entprellt Escape und Zeigerfreigabe 400 ms lang.
    await menu.waitFor({ timeout: 500 }).catch(() => {});
  }
  await menu.click();
  assert.ok(await stateIs(p, 'menu'));
}

async function reopenInReverse(host, guest, worldId) {
  await leaveToMenu(host);
  await leaveToMenu(guest);
  await openSaved(guest, worldId);
  await pair(guest, host);
}

async function resumed(a, b, savedHead) {
  const head = await sameLive(a, b);
  assert.ok(head && head.worldId === savedHead.worldId && head.rev >= savedHead.rev,
    `Weltstand nach Rollenwechsel: ${JSON.stringify({ head, savedHead })}`);
  metrics.saved.push(head);
  return true;
}

async function openJournal(p) {
  await p.page.keyboard.press('KeyJ');
  await windowNode(p, journal).waitFor();
  await command(p, 'tab-chapter').click();
}
const close = (p) => command(p, 'close').click();

async function action(p, input) {
  const old = await dbg(p, (d) => d.lastResult()?.actionId ?? -1);
  await input();
  const result = await until(p, (d, previous) => {
    const next = d.lastResult();
    return next && next.actionId !== previous && !d.pending() ? next : null;
  }, old);
  assert.ok(result, 'Eingabe erwartet eine neue bestätigte Aktion');
  return result;
}

async function vote(p, key = 'agree', { reason = null, keep = false } = {}) {
  await openJournal(p);
  const result = await action(p, () => command(p, key).click());
  assert.equal(result.reason, reason, key);
  assert.equal(result.accepted, !reason, key);
  if (!keep) await close(p);
  return result;
}

async function chapterStep(p, chapter, id) {
  assert.ok(await until(p, (d, [chapter, id]) => d.records().story?.[chapter]?.step === id, [chapter, id]),
    `${chapter} erwartet ${id}: ${JSON.stringify((await records(p))?.story)}`);
}

async function mapMarker(p, pos) {
  await command(p, 'tab-map').click();
  const pin = windowNode(p, `${journal} .glim-journal-map [data-kind="goal"]`);
  await p.page.waitForFunction(([selector, wanted]) => document.querySelector(selector)?.dataset.pos === wanted,
    [`${WIN} ${journal} .glim-journal-map [data-kind="goal"]`, pos.join(',')]);
  assert.equal(await pin.getAttribute('data-pos'), pos.join(','));
  await command(p, 'tab-chapter').click();
}

async function exportFixture(host, savedHead) {
  const pack = await ses(host, async (s) => {
    const store = s.net.store;
    const checkpoint = await store.exportState();
    const { encodeWorld } = await import(new URL('assets/js/os/store/apps/glimmer/save/codec.js', document.baseURI).href);
    return { text: encodeWorld(checkpoint), checkpoint, hash: await store.hash(checkpoint) };
  });
  const { checkpoint, hash } = pack;
  assert.equal(checkpoint.worldId, savedHead.worldId);
  assert.equal(checkpoint.rev, savedHead.rev);
  assert.equal(hash, savedHead.hash);
  assert.deepEqual(checkpoint.records.ability.formstab, { from: 'altwald' });
  assert.equal(checkpoint.records.story.altwald.step, 'frei');
  const label = 'lindhain-altwald-1.0';
  fs.writeFileSync(path.join(run.dir, label + '.glimmertal.world'), pack.text);
  const expected = {
    version: VERSIONS.app,
    worldId: checkpoint.worldId,
    rev: checkpoint.rev,
    hash,
    story: checkpoint.records.story,
    ability: checkpoint.records.ability,
    peaceful: checkpoint.records.storySettings.main.peaceful,
    hedda: checkpoint.records.villageQuest.hedda.stage,
    edits: checkpoint.blockEdits.filter(({ pos }) => pos.join() === stone.join()
      || customBridge.some((cell) => cell.join() === pos.join())
      || pos[0] >= form[0][0] && pos[0] <= form[1][0] && pos[1] === form[0][1] && pos[2] === form[0][2]),
  };
  fs.writeFileSync(path.join(run.dir, label + '.expect.json'), JSON.stringify(expected, null, 2) + '\n');
  metrics.fixture = { filename: label + '.glimmertal.world', ...savedHead };
}

const posOfMark = (p, ids) => dbg(p, (d, [placeId, anchorId]) => {
  const placement = d.sim.readState().places.find((entry) => entry.place.id === placeId);
  const anchor = placement?.place.anchors.find((x) => x.id === anchorId);
  return anchor?.pos.map((value, i) => value + placement.origin[i]) ?? null;
}, ids);

// Der Prüfpfad bestimmt Wegpunkte aus begehbaren Zellen im echten Gelände. Die Figur geht mit W-Taste;
// nur die Blickrichtung setzt der dokumentierte Prüfhaken. Jede Etappe läuft durch Kollision und WebRTC.
async function walk(p, goal, y = 20) {
  const route = await dbg(p, (d, [goal, y]) => {
    const start = [Math.floor(d.me().pos[0]), Math.floor(d.me().pos[2])];
    const target = goal.map(Math.floor);
    const key = ([x, z]) => `${x},${z}`;
    const queue = [start];
    const parents = new Map([[key(start), null]]);
    const passable = ([x, z]) => {
      if (!d.world.inBounds(x, y, z) || Math.hypot(x - target[0], z - target[1]) > 75) return false;
      const block = d.blocks.list[d.world.getIndex(x, y - 1, z)];
      return block?.solid && d.block(x, y, z) === 'block.air' && d.block(x, y + 1, z) === 'block.air';
    };
    for (let i = 0; i < queue.length; i++) {
      const current = queue[i];
      if (key(current) === key(target)) break;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next = [current[0] + dx, current[1] + dz];
        if (parents.has(key(next)) || !passable(next)) continue;
        parents.set(key(next), current);
        queue.push(next);
      }
    }
    if (!parents.has(key(target))) return { start, target, cells: null };
    const cells = [];
    for (let cur = target; key(cur) !== key(start); cur = parents.get(key(cur))) cells.unshift(cur);
    return { start, target, cells };
  }, [goal, y]);
  assert.ok(route.cells, `kein ebener Weg bei y=${y}: ${JSON.stringify(route)}`);
  const cells = [route.start, ...route.cells];
  const points = [];
  let previousDirection;
  for (let i = 1; i < cells.length; i++) {
    const direction = cells[i].map((value, axis) => value - cells[i - 1][axis]).join(',');
    if (previousDirection && direction !== previousDirection) points.push(cells[i - 1].map((value) => value + 0.5));
    previousDirection = direction;
  }
  points.push(goal);
  for (const [x, z] of points) {
    const moved = await walkTo(p, [x, y, z], { tol: 0.23, timeout: 24000, guest: await dbg(p, (d) => d.role === 'guest') });
    if (moved.moved) return walk(p, goal, y);                // eine Szene hat die Figur umgestellt: von dort neu suchen
    assert.ok(moved.ok, `Weg zu ${x},${y},${z} blieb bei ${moved.pos}`);
  }
}

async function adjacentFromGround(p, cell) {
  await face(p, [cell[0] + 0.5, cell[1] - 0.01, cell[2] + 0.5]);
  assert.ok(await until(p, (d, pos) => d.target()?.adjacent?.join() === pos.join(), cell, 3000),
    `Ziel ${cell} nicht im Zielkreuz: ${JSON.stringify(await dbg(p, (d) => ({ hit: d.target(), me: d.me().pos })))}`);
}

const set = (p) => windowNode(p, '.glim-play canvas').click({ button: 'right' });

async function verifiedOnBoth(a, b, pos, wanted) {
  for (const p of [a, b]) assert.ok(await until(p, (d, [where, block]) => d.block(...where) === block, [pos, wanted]), `${pos} erwartet ${wanted}`);
}

async function meetAtMark(a, b, ids) {
  const at = await posOfMark(a, ids);
  assert.ok(at, `Weltanker ${ids}`);
  await walk(a, [at[0] + 0.5, at[2] + 0.5], at[1]);
  await walk(b, [at[0] + 0.5, at[2] + 0.5], at[1]);
  return at;
}

try {
  const a = await setup('a');
  const b = await setup('b');
  await a.page.locator(way('open')).click();
  await windowNode(a, '[data-field="world-name"]').fill('4I – Zwei Formerinnen');
  await windowNode(a, '[data-act="create"]').click();
  await pair(a, b);
  const firstBinding = await Promise.all([a, b].map((p) => dbg(p, (d) => d.actorId)));
  assert.notEqual(...firstBinding);
  const worldId = await dbg(a, (d) => d.sim.readState().worldId);
  check('Store-Welt startet für beide in der Bruchlandung', await Promise.all([a, b].map(async (p) => (await records(p)).story.prolog.step)), ['bruchlandung', 'bruchlandung']);

  const spawn = await posOfMark(a, ['weidenhang', 'spawn.1']);
  await vote(a);
  await openJournal(b);
  await mapMarker(b, spawn);
  check('Karte zeigt den Startstein und Gast liest die Wahl der ersten Figur',
    await windowNode(b, `${journal} [aria-label="Zustimmungen"] [data-who="other"]`).getAttribute('data-voted'), 'true');
  await close(b);
  await vote(b);
  await deed([a, b], 'prolog', 'saat');

  const market = await meetAtMark(a, b, ['lindhain', 'market']);
  // Hedda geht um sieben zur Arbeit: Die Prüfung sucht sie so oft, wie es eine Spielerin täte
  const village = '[data-view="village"]:not([hidden])';
  for (let attempt = 0; attempt < 8 && !await windowNode(a, village).isVisible(); attempt++) {
    const approach = await dbg(a, (d) => {
      const person = d.people().find((who) => who.id === 'hedda');
      if (!person) return null;
      const [x, y, z] = person.pos.map(Math.floor);
      const [ownX, , ownZ] = d.me().pos;
      return [[x, z + 1], [x, z - 1], [x + 1, z], [x - 1, z]]
        .filter(([sx, sz]) => d.blocks.list[d.world.getIndex(sx, y - 1, sz)]?.solid
          && d.block(sx, y, sz) === 'block.air' && d.block(sx, y + 1, sz) === 'block.air')
        .map(([sx, sz]) => [sx + 0.5, sz + 0.5])
        .sort((a, b) => Math.hypot(a[0] - ownX, a[1] - ownZ) - Math.hypot(b[0] - ownX, b[1] - ownZ));
    });
    if (approach?.length) await walk(a, approach[0]).catch(() => {});
    const person = await dbg(a, (d) => d.people().find((who) => who.id === 'hedda')?.pos);
    await face(a, [person[0], person[1] + 1.05, person[2]]);
    if (!await until(a, (d) => d.use()?.personId === 'hedda', null, 2500)) continue;
    await a.page.keyboard.press('KeyQ');
    await windowNode(a, `${village} [data-key^="village.quest.accept:"]`).waitFor({ timeout: 4000 }).catch(() => {});
  }
  assert.ok(await windowNode(a, village).isVisible(), 'Hedda wird per Blick und Q erreicht');
  for (const event of ['village.quest.accept', 'village.quest.complete']) {
    assert.equal((await action(a, () => windowNode(a, `${village} [data-key^="${event}:"]`).click())).accepted, true, event);
  }
  await windowNode(a, `${village} [data-act="close"]`).click();
  await walk(a, [market[0] + 0.5, market[2] + 0.5]);
  await vote(a);
  await vote(b);
  await chapterStep(a, 'prolog', 'glimmerfaden');
  await evening([a, b]);
  await meetAtMark(a, b, ['weidenhang', 'path.start']);
  await vote(a);
  await vote(b);
  await chapterStep(a, 'prolog', 'frei');
  assert.ok((await records(a)).ability.thread);
  check('Heddas echter Auftrag und der Glimmstein am Abend öffnen nach beider Wahl den Altwald', (await records(a)).villageQuest.hedda.stage, 'completed');

  await visit([a, b], 'altwald', 'auftakt');
  check('Jorin schickt beide in den Altwald', (await records(b)).story.altwald.step, 'start');

  await Promise.all([[a, -21.5], [b, -23.5]].map(([p, x]) => go(p, [x, 20, 1.5])));
  await slot(a, wall);
  await adjacentFromGround(a, stone);
  assert.equal((await action(a, () => set(a))).accepted, true);
  await verifiedOnBoth(a, b, stone, wall);
  await vote(a, 'agree', { reason: 'occupied' });
  await walk(a, [-21.5, 4.5]);
  await adjacentFromGround(a, destination);
  await vote(a, 'relocate');
  await vote(b, 'relocate-other');
  check('Gemeinsame Versetzung speichert den neuen Marker', (await records(a)).story.altwald.stone, destination);
  check('Versetzung zählt für keine Startzustimmung', (await records(a)).story.altwald.votes ?? {}, {});
  await openJournal(b);
  await mapMarker(b, destination);
  await shot(b, '01-versetzter-stein');
  await close(b);

  await vote(a);
  const before = await saved(a, b);
  await reopenInReverse(a, b, worldId);
  assert.deepEqual(await Promise.all([a, b].map((p) => dbg(p, (d) => d.actorId))), firstBinding);
  check('Gastgeberrolle wechselt, Figurenbindung bleibt', await dbg(b, (d) => d.role), 'host');
  check('Beide öffnen denselben Stand der zuvor gemeinsam gesicherten Welt', await resumed(a, b, before));
  await verifiedOnBoth(a, b, stone, wall);
  await openJournal(b);
  await mapMarker(b, destination);
  check('Offene Startzustimmung bleibt nach Wiederbeitritt sichtbar',
    await windowNode(b, `${journal} [aria-label="Zustimmungen"] [data-who="other"]`).getAttribute('data-voted'), 'true');
  await close(b);
  await vote(b);
  await chapterStep(a, 'altwald', 'bruecke');

  // Das Auslegen über der Kante nutzt den allgemeinen Aktionsprüfhaken; es bleibt eine Bauaktion
  // durch den produktiven Host und den Gastkanal. Das Überqueren erfolgt mit echter Bewegung.
  await walk(a, [-24.5, 1.5]);
  for (const pos of customBridge) {
    assert.equal((await action(a, () => dbg(a, (d, [pos, blockId]) => d.request('block.set', { pos, blockId }), [pos, wall]))).accepted, true);
    await verifiedOnBoth(a, b, pos, wall);
  }
  await walk(a, [-34.5, 1.5]);
  check('Eigener Übergang erreicht die Schreinseite vor der Reparatur', (await dbg(a, (d) => d.me().pos))[0] < -32);
  await chapterStep(a, 'altwald', 'bruecke');
  check('Das Vorbauen überspringt Brücke und Gabe nicht', !!(await records(a)).ability.formstab, false);
  await shot(a, '02-eigener-uebergang');

  await walk(a, [-23.5, 1.5]);
  await walk(b, [-22.5, 1.5]);
  const beforeCost = await Promise.all([a, b].map((p) => dbg(p, (d) => d.items()['block.plank'])));
  await vote(a);
  await vote(b);
  await chapterStep(a, 'altwald', 'schrein');
  check('Brückenreparatur kostet je fünf Planken', await Promise.all([a, b].map((p) => dbg(p, (d) => d.items()['block.plank']))), beforeCost.map((n) => n - 5));
  for (const cell of customBridge) await verifiedOnBoth(a, b, cell, wall);
  await verifiedOnBoth(a, b, [-27, 19, 2], plank);

  const shrine = await meetAtMark(a, b, ['altwald', 'schrein']);
  await vote(b, 'agree', { reason: 'locked' });
  await face(a, [shrine[0] + 0.5, shrine[1] - 0.05, shrine[2] + 1.5]);
  // Der Faden zielt auf den Blick des letzten gezeichneten Bilds. Unter Last liegt zwischen Drehen und Taste sonst kein Bild,
  // und der Faden träfe noch die Wand in Laufrichtung statt den Boden am Tor.
  assert.ok(await until(a, (d, cell) => d.target()?.hit?.join() === cell.join(), [shrine[0], shrine[1] - 1, shrine[2] + 1]), 'Blick auf den Boden am Tor');
  assert.equal((await action(a, () => a.page.keyboard.press('KeyT'))).accepted, true, 'Glimmerfaden am Schrein');
  assert.ok(await dbg(a, (d) => d.thread()), 'eine Figur hält den Glimmerfaden');
  await vote(b);
  await vote(a);
  check('Schrein erfordert den gehaltenen Faden und beide Stimmen', (await records(b)).story.altwald.step, 'waechter');
  await chapterStep(a, 'altwald', 'waechter');
  await meetAtMark(a, b, ['altwald', 'waechter']);
  await vote(b, 'peaceful');
  await vote(a, 'riddle-verbinden');
  await vote(b, 'riddle-trennen');
  await chapterStep(a, 'altwald', 'waechter');
  await vote(b, 'riddle-verbinden');
  await chapterStep(a, 'altwald', 'waechter');
  await calmDown([a, b], 'altwald');
  await chapterStep(a, 'altwald', 'gabe');
  await vote(a);
  check('Erste Wahl allein vergibt die Gabe nicht', !!(await records(a)).ability.formstab, false);
  await vote(b);
  await chapterStep(a, 'altwald', 'probe');
  check('Nach der zweiten Wahl entsteht genau eine gemeinsame Formstab-Gabe', (await records(a)).story.altwald.done.filter((id) => id === 'gabe').length, 1);

  await deed([a, b], 'altwald', 'probe');
  await visit([a, b], 'altwald', 'heimkehr', { by: b });
  check('Jorin hört von der Amsel, der Altwald ist abgeschlossen', (await records(a)).story.altwald.step, 'frei');
  await go(b, [-37.5, 20, -0.5]);
  await slot(b, plank);
  const material = await dbg(b, (d) => d.items()['block.plank']);
  await openJournal(b);
  await command(b, 'formstab').click();
  await frames(b, 3);
  if (await windowNode(b, journal).isVisible()) await close(b);
  await adjacentFromGround(b, form[0]);
  await set(b);
  await frames(b, 3);
  await adjacentFromGround(b, form[1]);
  assert.equal((await action(b, () => set(b))).accepted, true);
  for (let x = form[0][0]; x <= form[1][0]; x++) await verifiedOnBoth(a, b, [x, 20, -3], plank);
  check('Zwei Setz-Eingaben bauen eine Dreierlinie und kosten drei Planken', await dbg(b, (d) => d.items()['block.plank']), material - 3);
  await shot(b, '03-formstab');
  const finished = await saved(b, a);
  await exportFixture(b, finished);
  await reopenInReverse(b, a, worldId);
  check('Gabe und Bauten bleiben nach zweitem Rollentausch gespeichert', await resumed(a, b, finished));
  for (let x = form[0][0]; x <= form[1][0]; x++) await verifiedOnBoth(a, b, [x, 20, -3], plank);
  for (const p of [a, b]) assert.deepEqual((await records(p)).ability.formstab, { from: 'altwald' });
} catch (error) {
  checks.check('Lauf ohne Abbruch', false, error.message);
  metrics.error = error.stack.replaceAll(os.homedir(), '~');
  for (const [i, p] of profiles.entries()) {
    await shot(p, `abbruch-${i}`);
    const status = await ses(p, (s) => ({
      role: s.net?.role, saved: s.net?.saved, state: s.state, actor: s.play?.debug.me(), story: s.play?.debug.records().story,
      target: s.play?.debug.target(), result: s.play?.debug.lastResult(),
      // Für Befunde am Schrein: Faden, gespeicherte Kapitelanker und die Figuren im bestätigten Stand
      thread: s.play?.debug.records().thread, storyPlace: s.play?.debug.records().storyPlace,
      actors: Object.fromEntries(Object.entries(s.play?.debug.sim.readState().actors ?? {}).map(([id, a]) => [id, a.pos])),
    })).catch(() => null);
    (metrics.abbruch ??= []).push(status);
  }
} finally {
  for (const p of profiles) await p.close();
}

const failed = checks.done(profiles.flatMap((p) => p.logs));
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), JSON.stringify(metrics, null, 2) + '\n');
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), checks.lines.join('\n') + '\n');
console.log(`4I · ${run.id} · ${path.relative(ROOT, run.dir)}`);
process.exitCode = failed ? 1 : 0;
