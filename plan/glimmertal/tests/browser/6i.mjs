// 6i.mjs — Store-Prüftor der Phase 6 (Auftrag phase-6/6i-store.md): zwei frische Store-Profile mit echter Verbindung.
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8036 GLIMMER_PLAYWRIGHT=<Projektwurzel>/plan/glimmertal/tests/node_modules/playwright \
//     python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/6i.mjs
//
// Stationen: 1 Store (1.0, Paket offline vollständig) · 3 Finale im Kampf (eigene Kopie der 0.9-Musterwelt) · 2 Finale friedlich
// (die 0.9-Musterwelt) · 4 Freies Formen am Hof · 5 Rollenwechsel mit Hof und Himmelsinseln · 6 Folgejahr: Fest, Nebengeschichte,
// Festmusik · 7 Musterwelt 1.0 über „Datei“ im Startmenü · 8 neue Welt (Generator 3): Schatzkiste und Inschrift, nach erneutem
// Öffnen erhalten · 9 Entfernen im App Store und erneutes Laden: die Welten bleiben (S13) · 10 Konsole beider Profile.
//
// Prüfhilfen (im Bericht aufgeführt): Die Musterwelt erhält vor dem Import zwei Stoff für die Ballonreparatur, weil 100 Münzen
// für Fabius’ Stoff (210 je Stück) nicht reichen. Die Kampfkopie trägt eine eigene Welt-ID. Den Blick richtet die Prüfung über
// debug.look aus, die Uhr für das Fest stellt debug.setClock der Gastgeberin vor (wie 3i-fest). Wege, Aktionen, Tagebuch,
// Abspann, Dorf-Dialog, Sichern, Export und Einladung laufen über die Bedienung (Tasten, Mausklicks, Knöpfe).
//
// Nur für die Entwicklung: GLIMMER_6I_OHNE_KAMPF=1 lässt Station 3 aus, GLIMMER_6I_BIS=<n> endet nach Station n,
// GLIMMER_6I_AB=8 geht nach dem Store gleich zur neuen Welt, GLIMMER_6I_AB=9 gleich zum Entfernen.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { BASE, PLAN, ROOT, WHERE, assertServer, desktop, inRegistry, mod, openProfile, runDir, shippedParts, storeInstall, tally } from '../lib.mjs';
import { WIN, connect, dbg, handFree, newWorld, sameLive, ses, stateIs, way } from './1i-licht-mess.mjs';
import { openSaved, panel, records } from './2i-hof-hilfen.mjs';
import { agreeHere, aimCell, approach, chooseGift, closeJournal, command, confirmed, creditsSeen, journal, journalAction, lookAt, node, openJournal,
  statusText, stride, useAt, wait, watchCredits } from './6i-hilfen.mjs';
import { calmDown, fight as winFight } from './waechter-hilfen.mjs';
import { visit } from './dorf-hilfen.mjs';

await assertServer();
const { VERSIONS } = await import(mod('glimmer/versions.js'));
const { CONTENT } = await import(mod('glimmer/save/migrations.js'));
const { decodeWorld, encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { blockTable } = await import(mod('glimmer/content/catalog.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { hashState } = await import(mod('glimmer/state.js'));
const { tickAt } = await import(mod('glimmer/sim/clock.js'));
const { blueprintCells } = await import(mod('glimmer/sim/building.js'));
const { cacheLoot, loreAt } = await import(mod('glimmer/sim/wild.js'));
const finaleChapter = (await import(mod('glimmer/content/chapters/finale.js'))).default;
const prolog = (await import(mod('glimmer/content/chapters/prolog.js'))).default;
const { BALLOON_REPAIR, CROWN_LEAVES, STORM_WALL_A, STORM_WALL_B } = await import(mod('glimmer/content/places/himmelsinseln.js'));

const codec = { blocks: blockTable(), validatePlace };
const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
const run = runDir('6i-store', day);
const checks = tally();
const profiles = [];
const portable = (text) => String(text).replaceAll(os.homedir(), '~');
const metrics = { address: BASE, checkout: WHERE, node: process.version, platform: `${os.platform()} ${os.arch()}`, connections: [], walked: [],
  heads: [], stations: {} };
const until = Number(process.env.GLIMMER_6I_BIS || 9);
const from = Number(process.env.GLIMMER_6I_AB || 1);
const shots = [];
const shot = async (p, label) => { await p.shot(path.join(run.dir, label + '.png')); shots.push(label + '.png'); };
const check = (name, value, extra = '') => {
  checks.check(name, !!value, extra);
  if (!value) throw Object.assign(new Error(name + (extra ? ` — ${extra}` : '')), { counted: true });
};
const center = ([x, y, z]) => [x + 0.5, y, z + 0.5];
const FIXTURE = 'tests/fixtures/saves/lindhain-drei-gaben-0.9.glimmertal.world';
const SAMPLE = 'lindhain-nach-dem-abspann-1.0';

// ---------- Musterwelt vorbereiten (Prüfhilfe: zwei Stoff) ----------
const source = fs.readFileSync(path.join(PLAN, FIXTURE), 'utf8');
function variant({ worldId = null, name = null } = {}) {
  const state = decodeWorld(source, codec);
  const first = Object.values(state.actors).sort((x, y) => x.slot - y.slot)[0].id;
  const inv = state.records.inventory[first];
  inv.items['item.cloth'] = (inv.items['item.cloth'] ?? 0) + 2;
  if (worldId) state.worldId = worldId;
  if (name) state.records.world.info.name = name;
  return { state, text: encodeWorld(state) };
}
const peaceful = variant();
const fight = variant({ worldId: 'w-6ikampf0000001', name: '6I – Weg mit Kampf' });

// ---------- Profile, Verbindung, Sichern ----------
async function setup(name) {
  const p = await openProfile(`6i-${run.id}-${name}`, { fresh: true, width: 1440, height: 900, headless: true });
  profiles.push(p);
  p.page.setDefaultTimeout(20000);
  await desktop(p.page);
  assert.ok(await storeInstall(p.page), `${name}: Glimmertal aus dem Store geladen`);
  metrics.chromium = p.ctx.browser()?.version() ?? 'Playwright Chromium';
  return p;
}
async function pair(host, guest) {
  await guest.page.locator(way('join')).click();
  const result = await connect(host, guest);
  assert.ok(result.ok, 'Store-Profile spielen gemeinsam');
  metrics.connections.push(result.ms);
  await watchCredits(host);
  await watchCredits(guest);
}
async function synchronized(a, b) {
  const result = await sameLive(a, b, 30000);
  assert.ok(result, 'Welt-ID, Revision und Hash stimmen auf beiden Profilen überein');
  metrics.heads.push(result);
  return result;
}
async function save(host, guest) {
  await handFree(host);
  await host.page.keyboard.press('Escape');
  await host.page.locator(panel('save')).click();
  await host.page.waitForFunction(() => document.querySelector('.win[data-app="glimmer"] .glim')._glimmer.session.net?.saved === 'both', null,
    { timeout: 30000 });
  return synchronized(host, guest);
}
async function leave(p) {
  const menu = p.page.locator(panel('menu'));
  for (let attempt = 0; attempt < 4 && !await menu.isVisible(); attempt++) {
    if (await stateIs(p, 'playing', 300)) await p.page.keyboard.press('Escape');
    await menu.waitFor({ timeout: 800 }).catch(() => {});
  }
  await menu.click();
  assert.ok(await stateIs(p, 'menu'), 'Startmenü');
  await ses(p, (s) => s.settled?.());
}
/** Kopf einer Welt in der Weltbibliothek dieses Profils (im Startmenü). → { rev, hash } oder null */
const shelved = (p, worldId) => ses(p, async (s, id) => {
  const w = (await (await s.library()).list()).find((e) => e.worldId === id);
  return w?.head ? { rev: w.head.rev, hash: w.head.hash } : null;
}, worldId);
async function importWorld(p, file, text) {
  await node(p, '[data-field="world-file"]').setInputFiles({ name: file, mimeType: 'application/json', buffer: Buffer.from(text) });
}

// ---------- Welt lesen ----------
async function anchorCell(p, placeId, anchorId) {
  const at = await dbg(p, (d, [placeId, anchorId]) => d.world.anchors().find((a) => a.placeId === placeId && a.id === anchorId)?.pos ?? null,
    [placeId, anchorId]);
  assert.ok(at, `Weltanker ${placeId}/${anchorId}`);
  return at;
}
async function step(pair, id, key, extra = '') {
  for (const p of pair) {
    const ok = await wait(p, (d, [id, key]) => d.records().story?.[id]?.step === key, [id, key], 40000);
    assert.ok(ok, `${id} erwartet ${key}${extra}: ${JSON.stringify((await records(p))?.story?.[id])}`);
  }
}
async function blocksAre(pair, cells, wanted, what) {
  for (const p of pair) {
    const ok = await wait(p, (d, [cells, id]) => cells.every((c) => d.block(...c) === id), [cells, wanted], 30000);
    assert.ok(ok, `${what}: ${wanted} auf ${await dbg(p, (d) => d.role)}`);
  }
}
const offset = (base, list) => list.map((o) => o.map((n, i) => n + base[i]));
const inventoryOf = (p, actorId) => dbg(p, (d, id) => d.records().inventory?.[id]?.items ?? {}, actorId);
const near = (pos, cell, r) => Math.hypot(pos[0] - cell[0] - 0.5, pos[2] - cell[2] - 0.5) <= r && Math.abs(pos[1] - cell[1]) < 0.8;
async function both(pair, fn) { return Promise.all(pair.map(fn)); }

// ---------- Ballon ----------
/** Beide gehen in den Korb am Anker (Innenraum 3 × 3): die erste links, die zweite rechts der Mitte. */
async function intoBasket(pair, anchorId) {
  const c = await anchorCell(pair[0], 'himmelsinseln', anchorId);
  await Promise.all([stride(pair[0], [c[0] - 0.5, c[1], c[2] + 0.5], { log: metrics.walked }),
    stride(pair[1], [c[0] + 1.5, c[1], c[2] + 0.5], { log: metrics.walked })]);
  return c;
}
/** Fahrt über „Benutzen“ am Korbboden; beide kommen am anderen Korb an. */
async function ride(pair, driver, from, to, kind = 'story.travel') {
  const c = await anchorCell(driver, 'himmelsinseln', from);
  const goal = await anchorCell(driver, 'himmelsinseln', to);
  const { use } = await useAt(driver, [c[0], c[1] - 1, c[2]], kind);
  if (kind === 'story.travel') await useAt(pair.find((p) => p !== driver), [c[0], c[1] - 1, c[2]], kind);       // W7: Die Frage braucht den Druck der anderen
  for (const p of pair) {
    const ok = await wait(p, (d, g) => {
      const at = (q) => Math.hypot(q[0] - g[0] - 0.5, q[2] - g[2] - 0.5) <= 3 && Math.abs(q[1] - g[1]) < 1.5;
      return at(d.me().pos) && d.other() && at(d.other().pos);
    }, goal, 30000);
    assert.ok(ok, `Fahrt ${from} → ${to} auf ${await dbg(p, (d) => d.role)}: ${JSON.stringify(await dbg(p, (d) => [d.me().pos, d.other()?.pos]))}`);
  }
  return use;
}

// ---------- Finale ----------
async function finale(pair, mode) {
  const [a, b] = pair;
  const tag = mode === 'kampf' ? 'Kampf' : 'friedlich';
  const actorIds = await both(pair, (p) => dbg(p, (d) => d.actorId));
  if (mode === 'kampf') {
    await openJournal(a, 'chapter');
    await confirmed(a, () => command(a, 'peaceful').click());
    await closeJournal(a);
    for (const p of pair) assert.ok(await wait(p, (d) => d.records().storySettings?.main?.peaceful === false), 'Friedlich aus');
  } else {
    for (const p of pair) assert.equal((await records(p)).storySettings?.main?.peaceful, true, 'Friedlich an');
  }
  // auftakt: Hedda schickt beide zum Ballon (Korrekturen G4)
  await visit(pair, 'finale', 'auftakt');
  // start: Story-Stein neben dem Ballon
  const stone = await anchorCell(a, 'himmelsinseln', 'story-stein');
  await Promise.all([stride(a, center(stone), { near: 1, log: metrics.walked }), stride(b, center(stone), { near: 1.6, log: metrics.walked })]);
  await shot(a, `${tag}-01-ballonwiese`);
  for (const p of pair) await agreeHere(p);
  await step(pair, 'finale', 'ballon');
  // ballon: Stoff und Planken, Zustimmung am Korb (beide stehen im Korb)
  const before = await both(pair, (p) => Promise.all(actorIds.map((id) => inventoryOf(p, id))));
  const basket = await intoBasket(pair, 'korb-tal');
  for (const p of pair) await agreeHere(p);
  await step(pair, 'finale', 'aufstieg');
  const tears = offset(basket, BALLOON_REPAIR.tears);
  const gaps = offset(basket, BALLOON_REPAIR.gaps);
  await blocksAre(pair, tears, 'block.envelope', 'Hülle geflickt');
  await blocksAre(pair, gaps, 'block.plank', 'Korb geschlossen');
  for (const p of pair) {
    const after = await Promise.all(actorIds.map((id) => inventoryOf(p, id)));
    const cloth = after.map((items) => items['item.cloth'] ?? 0);
    assert.deepEqual(cloth, [0, 0], 'zwei Stoff verbraucht');
    after.forEach((items, i) => assert.equal(items['block.plank'], before[0][i]['block.plank'] - 3, 'je drei Planken'));
  }
  // aufstieg: „Benutzen“ am Korb von beiden
  await useAt(a, [basket[0], basket[1] - 1, basket[2]], 'story.agree');
  await useAt(b, [basket[0], basket[1] - 1, basket[2]], 'story.agree');
  await step(pair, 'finale', 'inseln');
  const top = await anchorCell(a, 'himmelsinseln', 'korb-inseln');
  for (const p of pair) {
    assert.ok(await wait(p, (d, c) => Math.hypot(d.me().pos[0] - c[0] - 0.5, d.me().pos[2] - c[2] - 0.5) < 2.5 && Math.abs(d.me().pos[1] - c[1]) < 0.8,
      top), 'beide im Landekorb');
  }
  await shot(b, `${tag}-02-landekorb`);
  // inseln: zwei Windharfen
  const north = await anchorCell(a, 'himmelsinseln', 'harfe-nord');
  const south = await anchorCell(a, 'himmelsinseln', 'harfe-sued');
  await Promise.all([stride(a, center(north), { log: metrics.walked }), stride(b, center(south), { log: metrics.walked })]);
  await agreeHere(a, 'mark');
  await step(pair, 'finale', 'inseln');
  await agreeHere(b, 'partnerMark');
  await step(pair, 'finale', 'krone');
  await blocksAre(pair, offset(north, STORM_WALL_A), 'block.air', 'Sturmwand A offen');
  await shot(a, `${tag}-03-harfe`);
  // krone: der Sturmwächter
  const guard = await anchorCell(a, 'himmelsinseln', 'waechter');
  await Promise.all([stride(a, center(guard), { log: metrics.walked }), stride(b, [guard[0] - 0.5, guard[1], guard[2] + 1.5], { log: metrics.walked })]);
  if (mode === 'kampf') {
    metrics.sturmwaechter = await winFight(pair, 'finale');
  } else {
    await journalAction(a, 'riddle-vorauseilen');
    await journalAction(b, 'riddle-zusammenstehen');
    await step(pair, 'finale', 'krone', ' (verschiedene Antworten)');
    await journalAction(a, 'riddle-zusammenstehen');
    await step(pair, 'finale', 'krone', ' (vor der Handlung)');
    await calmDown(pair, 'finale');
  }
  await step(pair, 'finale', 'vereint');
  await blocksAre(pair, offset(guard, STORM_WALL_B), 'block.air', 'Sturmwand B offen');
  await shot(a, `${tag}-04-waechter`);
  // vereint: Faden zum Herz, beide stimmen zu
  const plaza = await anchorCell(a, 'himmelsinseln', 'kronenplatz');
  const heart = await anchorCell(a, 'himmelsinseln', 'herz');
  await Promise.all([stride(a, center(plaza), { log: metrics.walked }), stride(b, [plaza[0] - 0.5, plaza[1], plaza[2] + 0.5], { log: metrics.walked })]);
  const trunk = [heart[0], heart[1] - 1, heart[2]];
  await aimCell(a, trunk, [trunk[0] + 0.5, trunk[1] + 0.95, trunk[2] + 0.5]);
  await confirmed(a, () => a.page.keyboard.press('KeyT'));
  assert.ok(await dbg(a, (d) => d.thread()), 'Faden hält');
  for (const p of pair) await agreeHere(p);
  await step(pair, 'finale', 'gabe');
  await blocksAre(pair, offset(heart, CROWN_LEAVES), 'block.crown_glow', 'Krone leuchtet');
  await lookAt(a, [heart[0] + 0.5, heart[1] + 5, heart[2] + 0.5]);
  await shot(a, `${tag}-05-krone`);
  // gabe: Freies Formen für beide
  for (const p of pair) await agreeHere(p);
  await step(pair, 'finale', 'abspann');
  for (const p of pair) assert.deepEqual((await records(p)).ability.freiform, { from: 'finale' }, 'Gabe freiform');
  // abspann: öffnet sich auf beiden Geräten, A sieht ihn bis zum Ende, B überspringt
  const credits = (p) => node(p, '[data-view="credits"]');
  const shown = (p) => node(p, '[data-view="credits"][data-open="true"]');
  for (const p of pair) {
    await shown(p).waitFor({ timeout: 30000 });
    assert.equal(await credits(p).getAttribute('data-agree'), 'true', 'Abspann wartet auf Zustimmung');
  }
  await b.page.waitForTimeout(1200);
  await shot(b, `${tag}-06-abspann`);
  const seen = new Set();
  for (let i = 0; i < 20; i++) {
    const key = await credits(a).getAttribute('data-key');
    seen.add(key);
    if (key === 'people') { await a.page.waitForTimeout(1200); await shot(a, `${tag}-07-abspann-leute`); }
    if (key === 'thanks') break;
    await credits(a).locator('[data-act="next"]').click();
  }
  assert.ok(seen.has('thanks') && seen.has('figures') && seen.has('station-finale'), `Abspannseiten ${[...seen]}`);
  await confirmed(a, () => credits(a).locator('[data-act="next"]').click());
  await confirmed(b, () => credits(b).locator('[data-act="skip"]').click());
  await step(pair, 'finale', 'frei');
  for (const p of pair) assert.ok(!await credits(p).isVisible(), 'Abspann geschlossen');
  const counted = await both(pair, (p) => creditsSeen(p));
  assert.deepEqual(counted, [['true'], ['true']], `Abspann je Gerät genau einmal: ${JSON.stringify(counted)}`);
  // Wiedersehen im Tagebuch (Seite Verlauf) ohne neue Zustimmung
  for (const p of pair) {
    const last = await dbg(p, (d) => d.lastResult()?.actionId);
    await openJournal(p, 'history');
    await command(p, 'credits-history').click();
    await shown(p).waitFor();
    assert.equal(await credits(p).getAttribute('data-agree'), 'false', 'Wiedersehen ohne Zustimmung');
    await p.page.keyboard.press('Escape');
    await credits(p).waitFor({ state: 'hidden' });
    await p.page.waitForTimeout(400);
    assert.equal(await dbg(p, (d) => d.lastResult()?.actionId), last, 'Wiedersehen sendet nichts');
  }
  const rewatched = await both(pair, (p) => creditsSeen(p));
  assert.deepEqual(rewatched, [['true', 'false'], ['true', 'false']], JSON.stringify(rewatched));
  await step(pair, 'finale', 'frei');
  await step(pair, 'folgejahr', 'jahr');
  const head = await synchronized(a, b);
  const state = await records(a);
  return {
    head, pages: [...seen],
    progress: {
      finale: state.story.finale, folgejahr: state.story.folgejahr, freiform: state.ability.freiform,
      crown: await dbg(a, (d, cells) => [...new Set(cells.map((c) => d.block(...c)))], offset(heart, CROWN_LEAVES)),
      walls: await dbg(a, (d, cells) => [...new Set(cells.map((c) => d.block(...c)))], [...offset(north, STORM_WALL_A), ...offset(guard, STORM_WALL_B)]),
    },
  };
}

// ---------- Freies Formen ----------
async function findSite(p) {
  const site = await dbg(p, (d) => {
    const me = d.me().pos;
    const ok = (ox, oz) => {
      for (let x = ox - 3; x <= ox + 7; x++) for (let z = oz - 1; z <= oz + 5; z++) {
        if (d.block(x, 19, z) !== 'block.grass') return false;
        for (let y = 20; y <= 22; y++) if (d.block(x, y, z) !== 'block.air') return false;
      }
      return true;
    };
    let best = null;
    for (let ox = -22; ox <= 18; ox++) for (let oz = -20; oz <= 22; oz++) {
      if (!ok(ox, oz)) continue;
      const dist = Math.hypot(ox - me[0], oz - me[2]);
      if (!best || dist < best.dist) best = { ox, oz, dist };
    }
    return best;
  });
  assert.ok(site, 'freie Wiese am Hof für das Bauwerk');
  return site;
}
async function holdItem(p, item) {
  const bar = await dbg(p, (d) => d.bar());
  const i = bar.indexOf(item);
  assert.ok(i >= 0, `${item} auf der Leiste`);
  await p.page.keyboard.press('Digit' + (i + 1));
  assert.ok(await wait(p, (d, item) => d.held()[d.actorId] === item, item, 8000), `${item} in der Hand`);
}
/** Wartet, bis die Darstellung alle Teilstücke neu gebaut hat, und ein paar Bilder mehr. */
async function settled(p) {
  await wait(p, (d) => { const s = d.stats(); return s.queued === 0 && s.pendingJobs === 0; }, null, 20000);
  await p.page.waitForTimeout(500);
}
const rightClick = (p) => node(p, '.glim-play canvas').click({ button: 'right' });
async function placeBlock(p, cell) {
  const below = [cell[0], cell[1] - 1, cell[2]];
  await aimCell(p, below, [below[0] + 0.5, below[1] + 0.95, below[2] + 0.5]);
  assert.ok(await wait(p, (d, c) => d.target()?.adjacent?.join() === c.join() && d.target().canPlace, cell, 8000), `Zelle ${cell} zum Setzen`);
  await confirmed(p, () => rightClick(p));
}

async function freeform(pair) {
  const [a, b] = pair;
  const aId = await dbg(a, (d) => d.actorId);
  const site = await findSite(a);
  const { ox, oz } = site;
  const O = [ox, 20, oz];
  await Promise.all([stride(a, [ox + 1.5, 20, oz + 3.5], { log: metrics.walked }), stride(b, [ox - 1.5, 20, oz + 3.5], { log: metrics.walked })]);
  // Ein kleines, unsymmetrisches Bauwerk: drei Planken in einer Reihe, davor ein Stein, auf der dritten Planke ein Stein
  const P = 'block.plank', S = 'block.stone';
  const shape = [[0, 0, 0, P], [1, 0, 0, P], [2, 0, 0, P], [0, 0, 1, S], [2, 1, 0, S]];
  const start = await inventoryOf(a, aId);
  await holdItem(a, P);
  for (const [x, y, z] of shape.filter((c) => c[3] === P)) await placeBlock(a, [ox + x, 20 + y, oz + z]);
  await holdItem(a, S);
  for (const [x, y, z] of shape.filter((c) => c[3] === S)) await placeBlock(a, [ox + x, 20 + y, oz + z]);
  await blocksAre(pair, shape.filter((c) => c[3] === P).map(([x, y, z]) => [ox + x, 20 + y, oz + z]), P, 'Bauwerk Planken');
  await blocksAre(pair, shape.filter((c) => c[3] === S).map(([x, y, z]) => [ox + x, 20 + y, oz + z]), S, 'Bauwerk Steine');
  await shot(a, 'freiform-01-bauwerk');
  // Kopieren: zwei Ecken mit „Setzen“, Name im Tagebuch
  await chooseGift(a, 'freiform');
  const strip = node(a, '[data-glim-gift]');
  await strip.waitFor();
  assert.equal(await strip.getAttribute('data-mode'), 'copy');
  await aimCell(a, [ox, 20, oz + 1]);
  await rightClick(a);
  await aimCell(a, [ox + 2, 21, oz]);
  await rightClick(a);
  await node(a, `${journal} [data-view="bp-new"]`).waitFor({ timeout: 15000 });
  assert.match(await node(a, `${journal} [data-view="bp-new"]`).innerText(), /3 × 2 × 2/);
  await command(a, 'bp-name').fill('Schuppen');
  await shot(a, 'freiform-02-benennen');
  await confirmed(a, () => command(a, 'bp-save').click());
  const prints = (await records(a)).blueprint;
  const ids = Object.keys(prints);
  assert.equal(ids.length, 1, 'eine Blaupause');
  const id = ids[0];
  const print = prints[id];
  const sorted = (list) => list.map((c) => c.join()).sort();
  assert.deepEqual(sorted(print.cells), sorted(shape), 'Zellen der Blaupause');
  assert.deepEqual(print.size, [3, 2, 2]);
  assert.equal(print.name, 'Schuppen');
  assert.ok(await wait(b, (d, [id, cells]) => JSON.stringify(d.records().blueprint?.[id]?.cells) === JSON.stringify(cells), [id, print.cells]),
    'Blaupause auf dem Gastgerät');
  const afterCopy = await inventoryOf(a, aId);
  assert.equal(afterCopy[P], start[P] - 3, 'Kopieren verbraucht nichts');
  assert.equal(afterCopy[S], start[S] - 2);
  // Drehen und spiegeln, in die Hand nehmen, daneben setzen
  await command(a, `bp-pick-${id}`).click();
  await command(a, 'bp-turn').click();
  await command(a, 'bp-mirror-x').click();
  const want = blueprintCells(print, { turn: 1, mirror: 'x' });
  const view = node(a, `${journal} [data-view="bp-shape"]`);
  assert.equal(await view.getAttribute('data-turn'), '1');
  assert.equal(await view.getAttribute('data-mirror'), 'x');
  assert.equal(await view.locator('svg').getAttribute('data-cells'), want.cells.map((c) => c.join()).join(' '), 'Draufsicht wie blueprintCells');
  await shot(a, 'freiform-03-vorlage');
  await command(a, 'bp-hold').click();
  await node(a, journal).waitFor({ state: 'hidden' });
  assert.equal(await strip.getAttribute('data-mode'), 'place');
  const origin = [ox + 4, 20, oz];
  await aimCell(a, [origin[0], 19, origin[2]], [origin[0] + 0.5, 19.95, origin[2] + 0.5]);
  assert.ok(await wait(a, (d, c) => d.target()?.adjacent?.join() === c.join(), origin), 'Ursprung im Blick');
  await confirmed(a, () => rightClick(a));
  const placed = want.cells.map(([x, y, z, blockId]) => ({ pos: [origin[0] + x, origin[1] + y, origin[2] + z], blockId }));
  for (const p of pair) {
    assert.ok(await wait(p, (d, cells) => cells.every(({ pos, blockId }) => d.block(...pos) === blockId), placed), 'gesetzte Zellen auf beiden Geräten');
    const items = await inventoryOf(p, aId);
    assert.equal(items[P], start[P] - 6, 'Planken: drei gebaut, drei gesetzt');
    assert.equal(items[S], start[S] - 4, 'Steine: zwei gebaut, zwei gesetzt');
  }
  await chooseGift(a, 'freiform');
  // Die HUD-Zeile folgt erst mit dem nächsten Bild
  assert.ok(await strip.waitFor({ state: 'hidden', timeout: 8000 }).then(() => true, () => false), 'Gabe abgelegt');
  await lookAt(a, [ox + 3, 20.5, oz + 1]);
  await settled(a);
  await shot(a, 'freiform-04-gesetzt');
  await lookAt(b, [ox + 3, 20.5, oz + 1]);
  await settled(b);
  await shot(b, 'freiform-05-gast');
  // Liste im Tagebuch auf beiden Geräten, Löschen fragt nach
  await openJournal(a, 'blueprints');
  await command(a, `bp-delete-${id}`).click();
  const item = node(a, `.glim-journal-prints li[data-id="${id}"]`);
  assert.match(await item.innerText(), /wirklich löschen/);
  assert.ok(await command(a, `bp-remove-${id}`).isVisible());
  await shot(a, 'freiform-06-loeschen-fragt');
  await command(a, `bp-keep-${id}`).click();
  assert.ok(await command(a, `bp-delete-${id}`).isVisible(), 'Behalten bricht ab');
  assert.ok((await records(a)).blueprint[id], 'Blaupause bleibt');
  await closeJournal(a);
  await openJournal(b, 'blueprints');
  assert.match(await node(b, `.glim-journal-prints li[data-id="${id}"]`).innerText(), /Schuppen[\s\S]*3 × 2 × 2 · 5 Blöcke/);
  await shot(b, 'freiform-07-gast-tagebuch');
  await closeJournal(b);
  return { site: O, id, print, origin, turn: 1, mirror: 'x', placed: placed.length, used: { [P]: 6, [S]: 4 } };
}

// ---------- Dorf ----------
const villagePanel = '[data-view="village"]:not([hidden])';
async function openVillage(p, personId, cell) {
  if (personId) await personSpot(p, personId);
  else await festivalSpot(p, cell);
  const target = await wait(p, (d, id) => d.use()?.panel === 'village' && (d.use().personId ?? null) === id, personId ?? null, 8000);
  assert.ok(target, `Dialogziel ${personId ?? 'Fest'}: ${JSON.stringify(await dbg(p, (d) => ({ use: d.use(), pos: d.me().pos })))}`);
  await p.page.keyboard.press('KeyQ');
  await node(p, villagePanel).waitFor();
}
/**
 * Mitfeiern zielt auf den Marktblock. Die zwölf Festgäste stehen um den Markt und verdecken ihn je nach Blickrichtung; die
 * Figur probiert darum begehbare Plätze rund um den Markt, bis der Blick von oben auf den Marktblock frei ist.
 */
async function festivalSpot(p, market) {
  const block = [market[0], market[1] - 1, market[2]];
  const top = [block[0] + 0.5, block[1] + 0.95, block[2] + 0.5];
  const free = (d) => d.use()?.panel === 'village' && !d.use().personId;
  const tried = [];
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) {
    const way = await stride(p, [market[0] + dx + 0.5, market[1], market[2] + dz + 0.5], { log: metrics.walked }).catch(() => null);
    if (!way) { tried.push([dx, dz, 'kein Weg']); continue; }
    await lookAt(p, top);
    if (await wait(p, free, null, 3000)) return [dx, dz];
    tried.push([dx, dz, await dbg(p, (d) => d.use()?.what ?? null)]);
  }
  throw new Error(`Marktblock nicht frei im Blick: ${JSON.stringify(tried)}`);
}
/** Zur Person gehen, bis sie frei im Blick ist (beim Fest stehen andere Gäste dicht um den Markt). */
async function personSpot(p, personId) {
  const tried = [];
  for (let attempt = 0; attempt < 6; attempt++) {
    const person = await dbg(p, (d, id) => d.people().find((e) => e.id === id), personId);
    assert.ok(person, `${personId} ist da`);
    if (attempt) await stride(p, person.pos, { near: attempt < 3 ? 1.5 : 2.5, log: metrics.walked }).catch((e) => tried.push(e.message));
    const now = await dbg(p, (d, id) => d.people().find((e) => e.id === id), personId);
    await lookAt(p, [now.pos[0], now.pos[1] + 1.2, now.pos[2]]);
    if (await wait(p, (d, id) => d.use()?.personId === id, personId, 2000)) return;
    tried.push(await dbg(p, (d) => d.use()?.what ?? null));
  }
  throw new Error(`${personId} nicht frei im Blick: ${JSON.stringify(tried)}`);
}
const closeVillage = async (p) => {
  await node(p, `${villagePanel} [data-act="close"]`).click();
  await node(p, villagePanel).waitFor({ state: 'hidden' });
};

// ---------- Ablauf ----------
let a, b;
try {
  // 1 · Store
  a = await setup('a');
  b = await setup('b');
  for (const p of [a, b]) {
    const files = await inRegistry(p.page, (r) => r.files('glimmer'));
    const rel = files.map((u) => u.replace(`${BASE}/assets/js/os/store/apps/`, '')).sort();
    const missing = await p.page.evaluate(async (urls) => {
      const cache = await caches.open('fableos-apps');
      const out = [];
      for (const u of urls) if (!(await cache.match(u))) out.push(u);
      return out;
    }, files);
    const v = await inRegistry(p.page, (r) => r.info('glimmer').v);
    check(`Store · ${p === a ? 'A' : 'B'}: installiert ${v}, ${rel.length} Dateien wie ausgeliefert, alle im Offline-Cache`,
      v === VERSIONS.app && JSON.stringify(rel) === JSON.stringify(['glimmer.js', ...shippedParts()].sort()) && missing.length === 0,
      missing.join(', '));
  }
  metrics.stations.store = { version: VERSIONS.app, files: shippedParts().length + 1 };
  await shot(a, '01-store');

  if (from <= 7) { // Stationen 2 bis 7 hängen aneinander; Station 8 beginnt mit einer neuen Welt
  // 3 · Finale im Kampf (eigene Welt)
  if (!process.env.GLIMMER_6I_OHNE_KAMPF) {
    await importWorld(a, '6i-kampf.glimmertal.world', fight.text);
    await openSaved(a, fight.state.worldId);
    await pair(a, b);
    for (const p of [a, b]) assert.ok(await wait(p, (d, c) => d.sim.readState().records.world?.info?.content === c, CONTENT), `Inhaltsstand ${CONTENT}`);
    await synchronized(a, b);
    const result = await finale([a, b], 'kampf');
    metrics.stations.kampf = result;
    check('Finale im Kampf · Ballon, Fahrt, Harfen, vier Treffer abwechselnd, Krone, Herz, Abspann je Gerät einmal, Wiedersehen im Tagebuch', true,
      `Revision ${result.head.rev}`);
    await save(a, b);
    await leave(a);
    await leave(b);
  }

  // 2 · Finale friedlich (die Musterwelt 0.9)
  await importWorld(a, 'lindhain-drei-gaben-0.9.glimmertal.world', peaceful.text);
  await openSaved(a, peaceful.state.worldId);
  await pair(a, b);
  for (const p of [a, b]) assert.ok(await wait(p, (d, c) => d.sim.readState().records.world?.info?.content === c, CONTENT), `Inhaltsstand ${CONTENT}`);
  await synchronized(a, b);
  const calm = await finale([a, b], 'friedlich');
  metrics.stations.friedlich = calm;
  check('Finale friedlich · 0.9-Musterwelt auf Inhaltsstand 5, alle Schritte über Benutzen, Zustimmen, Faden und Abspann', true,
    `Revision ${calm.head.rev}`);
  if (metrics.stations.kampf) {
    check('Beide Wege enden mit denselben Fortschrittskennungen', JSON.stringify(metrics.stations.kampf.progress) === JSON.stringify(calm.progress),
      JSON.stringify(calm.progress.finale));
  }
  if (until < 4) throw Object.assign(new Error('Ende nach Station ' + until), { planned: true });

  // 4 · Freies Formen am Hof
  await intoBasket([a, b], 'korb-inseln');
  await ride([a, b], a, 'korb-inseln', 'korb-tal');
  const built = await freeform([a, b]);
  metrics.stations.freiform = built;
  check('Freies Formen · Bauwerk kopiert, als Blaupause gespeichert, gedreht und gespiegelt gesetzt, Zellen und Material auf beiden Geräten, Löschen fragt nach',
    true, `${built.id} bei ${built.origin}`);
  if (until < 5) throw Object.assign(new Error('Ende nach Station ' + until), { planned: true });

  // 5 · Rollenwechsel
  const worldId = peaceful.state.worldId;
  const binding = await both([a, b], (p) => dbg(p, (d) => d.actorId));
  const head = await save(a, b);
  await leave(a);
  await leave(b);
  // Beim Verlassen schreibt jedes Gerät einen letzten Schnappschuss (session.js dropNet); die Gastgeberin überführt dabei
  // Uhr und Figuren in eine Revision und schickt sie noch. Beide Geräte müssen danach denselben Kopf tragen.
  const shelf = await both([a, b], (p) => shelved(p, worldId));
  await openSaved(b, worldId);
  assert.ok(await stateIs(b, 'lobby'));
  const stored = await ses(b, async (s) => { const st = await s.net.store.exportState(); return { rev: st.rev, hash: await s.net.store.hash(st) }; });
  await pair(b, a);
  assert.equal(await dbg(b, (d) => d.role), 'host');
  assert.deepEqual(await both([a, b], (p) => dbg(p, (d) => d.actorId)), binding, 'Figuren bleiben gebunden');
  const resumed = await synchronized(b, a);
  for (const p of [a, b]) {
    const r = await records(p);
    assert.equal(r.story.folgejahr.step, 'jahr');
    assert.equal(r.story.finale.step, 'frei');
    assert.deepEqual(r.blueprint[built.id].cells, built.print.cells);
    assert.equal((await dbg(p, (d) => d.step()))?.chapterId, 'folgejahr', 'Folgejahr im HUD');
  }
  const sameShelf = shelf.every((h) => h && h.hash === shelf[0].hash && h.rev === shelf[0].rev);
  check('Rollenwechsel · gleicher Fingerabdruck auf beiden Geräten, B öffnet ihn als Gastgeberin, Kapitel folgejahr läuft, Blaupause da',
    sameShelf && shelf[0].rev >= head.rev && stored.hash === shelf[0].hash && stored.rev === shelf[0].rev,
    `gemeinsam gesichert ${head.rev}/${head.hash.slice(0, 12)}, nach dem Verlassen A ${shelf[0]?.rev}/${shelf[0]?.hash?.slice(0, 12)} · `
    + `B ${shelf[1]?.rev}/${shelf[1]?.hash?.slice(0, 12)}, geöffnet ${stored.rev}/${stored.hash.slice(0, 12)}, laufend ${resumed.rev}`);
  const door = await anchorCell(a, 'weidenhang', 'door');
  await Promise.all([stride(a, center(door), { near: 2.5, log: metrics.walked }), stride(b, center(door), { near: 2.5, log: metrics.walked })]);
  await lookAt(b, [door[0] + 0.5, door[1] + 1.5, door[2] + 0.5]);
  await shot(b, '05-hof');
  await intoBasket([a, b], 'korb-tal');
  await ride([a, b], b, 'korb-tal', 'korb-inseln');
  await shot(a, '05-himmelsinseln');
  await intoBasket([a, b], 'korb-inseln');
  await ride([a, b], a, 'korb-inseln', 'korb-tal');
  check('Rollenwechsel · beide besuchen den Hof und fahren mit dem Ballon zu den Himmelsinseln und zurück', true);
  metrics.stations.rollenwechsel = { head, shelf, stored, resumed };
  if (until < 6) throw Object.assign(new Error('Ende nach Station ' + until), { planned: true });

  // 6 · Folgejahr: Fest, Nebengeschichte, Festmusik
  const today = await dbg(b, (d) => d.time().day);
  assert.ok(today < 12, `Tag ${today} vor dem Blütenfest`);
  const market = await anchorCell(a, 'lindhain', 'market');
  await Promise.all([stride(a, center(market), { near: 2.2, log: metrics.walked }), stride(b, center(market), { near: 2.2, log: metrics.walked })]);
  const sceneBefore = await both([a, b], (p) => wait(p, (d) => d.audio().music.scene?.place === 'lindhain' && 'lindhain', null, 15000)
    .then((ok) => ok || dbg(p, (d) => d.audio().music.scene?.place ?? null)));
  await dbg(b, (d, tick) => d.setClock(tick), tickAt(12, 12));
  // Der Sprung über die Tage bringt die Morgenkarte; beide schließen sie wie im Spiel
  for (const p of [a, b]) {
    const card = node(p, '[data-glim-summary] [data-act="close"]');
    if (await card.waitFor({ timeout: 15000 }).then(() => true, () => false)) await card.click();
  }
  for (const p of [a, b]) {
    assert.ok(await wait(p, (d) => d.time().day === 12 && d.people().filter((e) => e.activity === 'festival').length === 12, null, 40000), 'Festgäste');
    assert.ok(await wait(p, (d) => d.audio().music.scene?.place === 'fest', null, 15000), 'Festmusik');
  }
  const aId = await dbg(a, (d) => d.actorId);
  const bId = await dbg(b, (d) => d.actorId);
  const giftBefore = [await inventoryOf(b, aId), await inventoryOf(b, bId)];
  await openVillage(a, null, market);
  await shot(a, '06-fest');
  await confirmed(a, () => node(a, `${villagePanel} [data-key="village.festival:"]`).click());
  await closeVillage(a);
  for (const p of [a, b]) {
    assert.ok(await wait(p, (d) => d.records().story?.folgejahr?.done?.includes('fest.spring')), 'fest.spring vermerkt');
    const r = await records(p);
    assert.deepEqual(r.villageFestival.blossom, { year: 1, day: 12, first: 1 });
  }
  const gain = (after, before) => Object.fromEntries(Object.keys(after).filter((k) => after[k] !== (before[k] ?? 0)).map((k) => [k, after[k] - (before[k] ?? 0)]));
  const gifts = [];
  for (const p of [a, b]) gifts.push(gain(await inventoryOf(p, aId), giftBefore[0]), gain(await inventoryOf(p, bId), giftBefore[1]));
  const gift = gifts[0];
  assert.ok(Object.keys(gift).length === 1, `gemeinsame Gabe: ${JSON.stringify(gifts)}`);
  for (const g of gifts) assert.deepEqual(g, gift, 'beide gleich beschenkt, auf beiden Geräten gleich');
  await openVillage(b, 'hedda');
  assert.ok(await node(b, `${villagePanel} .glim-village-side`).isVisible(), 'Nebengeschichte im Gespräch');
  await shot(b, '06-hedda');
  await confirmed(b, () => node(b, `${villagePanel} [data-key="village.side:"]`).click());
  await closeVillage(b);
  for (const p of [a, b]) {
    assert.ok(await wait(p, (d) => d.records().sideStory?.hedda?.step === 'holz'), 'Heddas Nebengeschichte Schritt 2');
    assert.deepEqual((await records(p)).sideStory.hedda.done, ['chronik']);
  }
  const sceneAfter = await both([a, b], (p) => dbg(p, (d) => d.audio().music.scene?.place ?? null));
  check('Folgejahr · Blütenfest des Folgejahrs, gemeinsame Gabe, Heddas Nebengeschichte einen Schritt weiter, Musik wechselt zum Fest',
    sceneBefore.every((s) => s === 'lindhain') && sceneAfter.every((s) => s === 'fest'), `Musik ${sceneBefore} → ${sceneAfter}, Gabe ${JSON.stringify(gift)}`);
  metrics.stations.folgejahr = { day: today, sceneBefore, sceneAfter, gift, side: (await records(a)).sideStory.hedda };
  if (until < 7) throw Object.assign(new Error('Ende nach Station ' + until), { planned: true });

  // 7 · Musterwelt 1.0 über „Datei“ im Startmenü
  const last = await save(b, a);
  await leave(a);
  await leave(b);
  // Wie beim Rollenwechsel schreibt jedes Gerät beim Verlassen noch einen Schnappschuss. Hier geht der Gast A zuerst: die
  // Gastgeberin B überführt danach Uhr und Figuren in eine Revision, die A nicht mehr erreicht. A hält dann den gemeinsam
  // gesicherten Kopf, B einen darauf folgenden; beim nächsten Beitritt gleicht der Abgleich das aus.
  const kept = await both([a, b], (p) => shelved(p, worldId));
  const [download] = await Promise.all([b.page.waitForEvent('download', { timeout: 30000 }),
    node(b, `.glim-world[data-world="${worldId}"] [data-act="export-world"]`).click()]);
  const exported = path.join(run.dir, `${SAMPLE}.glimmertal.world`);
  await download.saveAs(exported);
  const text = fs.readFileSync(exported, 'utf8');
  const state = decodeWorld(text, codec);
  const hash = await hashState(state);
  check('Musterwelt 1.0 · Export aus dem Startmenü trägt Bs Kopf nach dem gemeinsamen Sichern und Verlassen, A hält den gesicherten oder denselben',
    kept[1]?.rev === state.rev && kept[1]?.hash === hash && state.worldId === worldId && state.rev >= last.rev
    && [last, kept[1]].some((h) => h.rev === kept[0]?.rev && h.hash === kept[0]?.hash),
    `gemeinsam gesichert ${last.rev}/${last.hash.slice(0, 12)}, A ${kept[0]?.rev}/${kept[0]?.hash?.slice(0, 12)}, B ${kept[1]?.rev}/${kept[1]?.hash?.slice(0, 12)}, `
    + `Datei ${state.rev}/${hash.slice(0, 12)}`);
  const expect = {
    file: `${SAMPLE}.glimmertal.world`,
    from: 'lindhain-drei-gaben-0.9.glimmertal.world (mit zwei Stoff für die Ballonreparatur)',
    made: `browser/6i.mjs, Lauf ${run.id}: Store-Fassung 1.0, Finale friedlich, Blaupause, Rollenwechsel, Blütenfest, Heddas Nebengeschichte; mit B als Gastgeberin gesichert und über „Datei“ exportiert`,
    worldId: state.worldId,
    rev: state.rev,
    hash,
    content: state.records.world.info.content,
    generator: state.generator,
    story: state.records.story,
    storySettings: state.records.storySettings,
    ability: state.records.ability,
    blueprint: state.records.blueprint,
    sideStory: state.records.sideStory,
    villageFestival: state.records.villageFestival,
    placed: { origin: built.origin, turn: built.turn, mirror: built.mirror },
  };
  fs.writeFileSync(path.join(run.dir, `${SAMPLE}.expect.json`), JSON.stringify(expect, null, 2) + '\n');
  metrics.stations.musterwelt = { saved: last, kept, rev: state.rev, hash };
  if (until < 8) throw Object.assign(new Error('Ende nach Station ' + until), { planned: true });

  }

  if (from <= 8) {
  // 8 · Neue Welt mit Generator 3: Hof, Prolog, Schatzkiste und Inschrift
  await newWorld(a, '6I – Neue Wildnis');
  await pair(a, b);
  const fresh = await synchronized(a, b);
  const meta = await dbg(a, (d) => { const s = d.sim.readState(); return { seed: s.seed, generator: s.generator, bounds: s.bounds }; });
  const hof = await anchorCell(a, 'weidenhang', 'door');
  for (const p of [a, b]) {
    const r = await records(p);
    assert.equal(await dbg(p, (d) => d.sim.readState().generator), 3, 'Generator 3');
    assert.equal(r.world.info.content, CONTENT, `Inhaltsstand ${CONTENT}`);
    assert.equal(r.story.prolog?.step, prolog.steps[0].id, 'Prolog beginnt');
    const pos = await dbg(p, (d) => [d.me().pos, d.other()?.pos]);
    assert.ok(pos.every((q) => q && Math.hypot(q[0] - hof[0], q[2] - hof[2]) < 20), `beide am Hof: ${JSON.stringify(pos)}`);
  }
  check('Neue Welt · Generator 3, Inhaltsstand 5, beide am Hof, Prolog beginnt', true, `${fresh.worldId} Startwert ${meta.seed}`);
  await settled(a);
  await shot(a, '08-neue-welt');
  const ruin = await a.page.evaluate(async (meta) => {
    const { wildSites } = await import('/assets/js/os/store/apps/glimmer/world/terrain.js');
    const r = wildSites(meta).home.ruin;
    return { x: r.x, z: r.z, f: r.f, turn: r.turn, cache: r.cache, inscription: r.inscription };
  }, meta);
  const aKey = await dbg(a, (d) => d.actorId);
  const lootBefore = await inventoryOf(a, aKey);
  const atCache = await approach(a, ruin.cache, { log: metrics.walked });
  await useAt(a, ruin.cache, 'cache.open', atCache.point);
  const found = await statusText(a);
  assert.match(found, /^Gefunden: /);
  await shot(a, '08-schatzkiste');
  const loot = cacheLoot(meta.seed, ruin.cache);
  const key = ruin.cache.join(',');
  for (const p of [a, b]) {
    assert.ok(await wait(p, (d, [k, pos]) => d.records().cache?.[k] && d.block(...pos) === 'block.former_cache_open', [key, ruin.cache]), 'Kiste offen');
    const items = await inventoryOf(p, aKey);
    for (const [id, n] of loot) assert.equal(items[id] ?? 0, (lootBefore[id] ?? 0) + n, `Beute ${id}`);
  }
  const atStone = await approach(a, ruin.inscription, { log: metrics.walked });
  await useAt(a, ruin.inscription, 'lore.read', atStone.point);
  const reading = await statusText(a);
  const loreId = loreAt(meta.seed, ruin.inscription, 2);
  const box = await a.page.evaluate((w) => {
    const el = document.querySelector(`${w} .glim-hud-status`);
    const r = el.getBoundingClientRect();
    const win = document.querySelector(w).getBoundingClientRect();
    return { inside: r.left >= win.left && r.right <= win.right && r.top >= win.top && r.bottom <= win.bottom, clipped: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1 };
  }, WIN);
  assert.ok(reading.includes('„') && box.inside && !box.clipped, `Inschrift lesbar: ${reading} ${JSON.stringify(box)}`);
  await shot(a, '08-inschrift');
  for (const p of [a, b]) assert.ok(await wait(p, (d, id) => d.records().lore?.[id], loreId), 'Inschrift vermerkt');
  check('Neue Welt · Schatzkiste der Wildnis geöffnet und Inschrift gelesen, Beute und Datensätze auf beiden Geräten, Meldungen lesbar', true,
    `${found} · ${reading.slice(0, 60)}…`);
  await save(a, b);
  await leave(a);
  await leave(b);
  await openSaved(a, fresh.worldId);
  await pair(a, b);
  await synchronized(a, b);
  for (const p of [a, b]) {
    const r = await records(p);
    assert.ok(r.cache?.[key] && r.lore?.[loreId], 'Datensätze nach erneutem Öffnen');
    assert.equal(await dbg(p, (d, pos) => d.block(...pos), ruin.cache), 'block.former_cache_open');
    const items = await inventoryOf(p, aKey);
    for (const [id, n] of loot) assert.equal(items[id] ?? 0, (lootBefore[id] ?? 0) + n, `Beute ${id} nach erneutem Öffnen`);
  }
  check('Neue Welt · nach Sichern und erneutem Öffnen bleiben Kiste, Beute und Inschrift', true);
  metrics.stations.wildnis = { worldId: fresh.worldId, seed: meta.seed, ruin, loot, loreId, found, reading };
  await settled(b);
  await shot(b, '08-wieder-offen');
  await leave(a);
  await leave(b);
  }
  if (until < 9) throw Object.assign(new Error('Ende nach Station ' + until), { planned: true });

  // 9 · Entfernen im App Store: Der Dialog sagt, was bleibt, und nach dem erneuten Laden ist alles wieder da
  if (from > 8) {
    await newWorld(a, '6I – bleibt liegen');
    assert.ok(await stateIs(a, 'lobby'), 'Lobby der neuen Welt');
    await node(a, '[data-act="back"]').first().click();
  }
  assert.ok(await stateIs(a, 'menu'), 'Startmenü vor dem Entfernen');
  const worldsOf = (p) => ses(p, async (s) => (await (await s.library()).list()).map((w) => `${w.worldId}/${w.head?.rev}/${w.head?.hash}`).sort());
  const shelf = await worldsOf(a);
  assert.ok(shelf.length, 'mindestens eine Welt');
  /** Fragt über den Papierkorb in „Installiert“ nach dem Entfernen. → Text des Dialogs, der offen bleibt */
  const askRemove = async (name) => {
    const store = a.page.locator('.win[data-app="store"]');
    await a.page.locator('#dock .dock-item[data-app="store"]').click();
    await store.getByRole('button', { name: /^Installiert/ }).click();
    await store.getByRole('button', { name: `${name} entfernen`, exact: true }).click();
    const box = a.page.getByRole('alertdialog', { name: `„${name}“ entfernen?` });
    await box.waitFor({ timeout: 5000 });
    await a.page.waitForTimeout(400);
    return { box, text: await box.innerText() };
  };
  const other = await askRemove('Kalender');
  check('Entfernen · bei einer anderen App gilt der bisherige Text',
    other.text.includes('Die App und ihre gespeicherten Daten werden von diesem Gerät gelöscht.'), other.text.replace(/\s+/g, ' '));
  await other.box.getByRole('button', { name: 'Abbrechen' }).click();
  const own = await askRemove('Glimmertal');
  check('Entfernen · Glimmertal sagt, dass Welten und Entwürfe auf dem Gerät bleiben',
    own.text.includes('eure Welten und Baumeister-Entwürfe bleiben auf diesem Gerät. Lädst du Glimmertal wieder, sind sie noch da.') && !own.text.includes('Daten werden'), own.text.replace(/\s+/g, ' '));
  await shot(a, '09-entfernen');
  await own.box.getByRole('button', { name: 'Entfernen' }).click();
  await a.page.waitForFunction(() => !document.querySelector('.win[data-app="glimmer"]'), null, { timeout: 10000 });
  assert.equal(await inRegistry(a.page, (r) => r.isInstalled('glimmer')), false, 'Glimmertal entfernt');
  assert.ok(await storeInstall(a.page), 'erneut aus dem Store geladen');
  for (const entry of shelf) await node(a, `.glim-world[data-world="${entry.split('/')[0]}"]`).waitFor({ timeout: 10000 });
  check('Entfernen · nach dem erneuten Laden stehen alle Welten unverändert in der Liste', JSON.stringify(await worldsOf(a)) === JSON.stringify(shelf), `${shelf.length} Welten`);
  await shot(a, '09-wieder-da');
} catch (error) {
  if (!error.planned) {
    metrics.error = portable(error.stack ?? error.message);
    if (!error.counted) checks.check(portable(error.message), false);
    for (const [i, p] of profiles.entries()) await p.shot(path.join(run.dir, `fehler-${i}.png`)).catch(() => {});
  } else checks.note(error.message);
} finally {
  const logs = profiles.flatMap((p) => p.logs).map(portable);
  const failures = checks.done(logs);
  const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
  metrics.shots = shots;
  fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), [
    'Aufruf: env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=' + BASE + ' python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/6i.mjs',
    'Arbeitskopie ' + WHERE + ' · HEAD ' + commit,
    'Node ' + process.version + ' · ' + metrics.platform + ' · Chromium ' + (metrics.chromium ?? '?') + ' kopflos, stumm, zwei frische Profile',
    ...checks.lines.map(portable),
    '',
  ].join('\n'));
  fs.writeFileSync(path.join(run.dir, 'messwerte.json'), JSON.stringify(metrics, null, 2) + '\n');
  for (const p of profiles) await p.close();
  process.exitCode = failures ? 1 : 0;
}
