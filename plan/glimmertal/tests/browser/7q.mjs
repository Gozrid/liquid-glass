// 7q.mjs — Abnahme der Vollversion (Auftrag phase-7/7q.md): eine neue Welt von der Bruchlandung bis ins Folgejahr, zwei frische
// Store-Profile, echte Verbindung, ohne Fenster und stumm. Aufruf vom Wurzelverzeichnis der Arbeitskopie:
//   env -u HEADED GLIMMER_7Q_PORT=8041 GLIMMER_PLAYWRIGHT=<Projektwurzel>/plan/glimmertal/tests/node_modules/playwright \
//     python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/7q.mjs
// Das Tor startet wie 0e-offline und 3i-update einen eigenen Server (GLIMMER_7Q_PORT, Vorgabe 8041) und beendet ihn vor dem
// Offline-Start. GLIMMER_URL zählt hier nicht. Belege: berichte/7q/<Laufkennung>/ (Bilder, protokoll.txt, messwerte.json).
//
// Stationen (STATIONS unten): store · muster (jede Musterwelt importieren und zu zweit öffnen) · welt (Generator 3, Tageslänge 20,
// Namen) · prolog · beet (Möhren, Möhrensaft, Stärke „Flinke Füße“) · altwald · wechsel1 (Rollenwechsel) · spiegelsee (Gast
// schließt die App nach der ersten Zustimmung) · kammgebirge · moor (Gastgeberin schließt ohne Sichern) · material (Prüfhilfe) ·
// finale (Abspann mit Namen) · wechsel2 · formen · fest (Folgejahr, Anrede, Nebengeschichte) · wildnis (Kiste, Inschrift, Karte) ·
// moebel · wesen (Glimmerwesen, schläft im Bett) · nacht (Gefahr, Friedlich) · offline (Musterwelt, Server aus, beide starten).
//
// Prüfhilfen (alle im Bericht): Blick über debug.look, Uhr der Gastgeberin über debug.setClock, „material“ ersetzt die Welt in
// beiden Weltbibliotheken durch dieselbe Datei mit zwei Stoff, Glimmerbeersaat, einer Glimmerbeere und Dünger im Gepäck.
// Wege, Aktionen, Tagebuch, Gespräche, Herstellen, Sichern, Export und Einladung laufen über die Bedienung.
//
// Nur für die Entwicklung: GLIMMER_7Q_AB=<station> und GLIMMER_7Q_STAND=<Weltdatei> beginnen mit einer gesicherten Zwischenwelt
// (Stände liegen nach jeder Station unter .lokal/7q-staende/<Lauf>/), GLIMMER_7Q_BIS=<station> endet danach.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const PORT = Number(process.env.GLIMMER_7Q_PORT || 8041);
if (!Number.isSafeInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error('Ungültiger GLIMMER_7Q_PORT');
process.env.GLIMMER_URL = `http://127.0.0.1:${PORT}`;
const { BASE, PLAN, ROOT, WHERE, desktop, inRegistry, mod, openProfile, runDir, shippedParts, sleep, storeInstall, tally, closeApp } = await import('../lib.mjs');
const { WIN, dbg, frames, loaded, ses, stateIs, until, walkTo, way } = await import('./1i-licht-mess.mjs');
const { face, panel } = await import('./2i-hof-hilfen.mjs');
const H = await import('./7q-hilfen.mjs');
const S6 = await import('./6i-hilfen.mjs');
const { calmDown } = await import('./waechter-hilfen.mjs');
const { daytime, deed, evening, visit } = await import('./dorf-hilfen.mjs');
const { agreeHere, aimCell, approach, chooseGift, confirmed, creditsSeen, journalAction, lookAt, statusText, useAt, wait } = S6;
const { anchorCell, both, center, clockTo, command, go, hold, journal, node, openJournal, closeJournal, records, step } = H;

const { decodeWorld, encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { blockTable } = await import(mod('glimmer/content/catalog.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { hashState } = await import(mod('glimmer/state.js'));
const { VERSIONS } = await import(mod('glimmer/versions.js'));
const { CONTENT } = await import(mod('glimmer/save/migrations.js'));
const codec = { blocks: blockTable(), validatePlace };

const STATIONS = ['store', 'muster', 'welt', 'prolog', 'beet', 'altwald', 'wechsel1', 'spiegelsee', 'kammgebirge', 'moor', 'material',
  'finale', 'wechsel2', 'formen', 'fest', 'wildnis', 'moebel', 'wesen', 'nacht', 'offline'];
const FROM = process.env.GLIMMER_7Q_AB || 'store';
const UNTIL = process.env.GLIMMER_7Q_BIS || 'offline';
if (!STATIONS.includes(FROM) || !STATIONS.includes(UNTIL)) throw new Error(`Station unbekannt: ${FROM} · ${UNTIL}`);
const wanted = (s) => STATIONS.indexOf(s) >= STATIONS.indexOf(FROM) && STATIONS.indexOf(s) <= STATIONS.indexOf(UNTIL);

const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
const run = runDir('7q', day);
const stands = path.join(PLAN, '.lokal/7q-staende', run.id);
const checks = tally();
const portable = (text) => String(text).replaceAll(os.homedir(), '~');
const metrics = { address: BASE, checkout: WHERE, node: process.version, platform: `${os.platform()} ${os.arch()}`, version: VERSIONS,
  from: FROM, until: UNTIL, connections: [], heads: [], walked: [], music: {}, stations: {}, seconds: {}, helpers: [], bindingChanges: [] };
const shots = [];
const profiles = [];
const closedLogs = [];
const t0 = Date.now();
const shot = async (p, label) => { await p.shot(path.join(run.dir, label + '.png')); shots.push(label + '.png'); };
const check = (name, value, extra = '') => {
  checks.check(name, !!value, extra);
  if (!value) throw Object.assign(new Error(name + (extra ? ` — ${extra}` : '')), { counted: true });
};
const helper = (text) => { metrics.helpers.push(text); checks.note(`Prüfhilfe: ${text}`); };
const note = (text) => checks.note(text);
const NAMES = { a: 'Lena', b: 'Tom' };
const SAMPLE = 'glimmertal-vollversion-1.0';

// Laufender Zusammenhang: wer Gastgeberin ist, welche Welt, welche Figur zu welchem Profil gehört.
const ctx = { A: null, B: null, host: null, guest: null, worldId: null, actor: {}, day: 1 };
const pairOf = () => [ctx.host, ctx.guest];
const nameOf = (p) => (p === ctx.A ? 'A' : 'B');
const music = async (label, want) => {
  const got = await both(pairOf(), (p) => wait(p, (d, w) => d.audio().music.scene?.place === w && w, want, 15000).then((ok) => ok || H.musicOf(p)));
  metrics.music[label] = got;
  return got.every((g) => g === want);
};

// ---------- Profile ----------
async function setup(name, { fresh = true } = {}) {
  const p = await openProfile(`7q-${run.id}-${name}`, { fresh, width: 1440, height: 900, headless: true });
  profiles.push(p);
  p.page.setDefaultTimeout(20000);
  await desktop(p.page);
  metrics.chromium = p.ctx.browser()?.version() ?? 'Playwright Chromium';
  return p;
}
async function closeProfiles() {
  for (const p of profiles.splice(0)) { closedLogs.push(...p.logs); await p.close(); }
}
const pairUp = (host, guest) => H.pair(host, guest, metrics.connections);
const synced = (a, b) => H.synchronized(a, b, metrics.heads);
const saveNow = () => H.save(ctx.host, ctx.guest, metrics.heads);

async function keepStand(label) {
  if (!ctx.host || !await stateIs(ctx.host, 'playing', 500)) return;
  // laufender Stand der Gastgeberin (nicht der zuletzt gesicherte), nur für die Entwicklung, ohne zusätzliches Sichern
  const pack = await ses(ctx.host, async (s) => {
    const { encodeWorld } = await import(new URL('assets/js/os/store/apps/glimmer/save/codec.js', document.baseURI).href);
    return { text: encodeWorld(s.play.debug.sim.readState()) };
  }).catch(() => H.exportState(ctx.host));
  fs.mkdirSync(stands, { recursive: true });
  fs.writeFileSync(path.join(stands, `${String(STATIONS.indexOf(label)).padStart(2, '0')}-${label}.glimmertal.world`), pack.text);
}

// =====================================================================================================================
// 1 · Store
async function stationStore() {
  for (const [p, tag] of [[ctx.A, 'A'], [ctx.B, 'B']]) {
    assert.ok(await storeInstall(p.page), `${tag}: Glimmertal aus dem Store geladen`);
    const files = await inRegistry(p.page, (r) => r.files('glimmer'));
    const rel = files.map((u) => u.replace(`${BASE}/assets/js/os/store/apps/`, '')).sort();
    const missing = await p.page.evaluate(async (urls) => {
      const cache = await caches.open('fableos-apps');
      const out = [];
      for (const u of urls) if (!(await cache.match(u))) out.push(u);
      return out;
    }, files);
    const v = await inRegistry(p.page, (r) => r.info('glimmer').v);
    check(`Store · ${tag}: Fassung ${v} installiert, ${rel.length} Dateien wie ausgeliefert, alle im Offline-Cache`,
      v === VERSIONS.app && JSON.stringify(rel) === JSON.stringify(['glimmer.js', ...shippedParts()].sort()) && missing.length === 0,
      missing.join(', '));
  }
  metrics.stations.store = { version: VERSIONS.app, files: shippedParts().length + 1 };
  await shot(ctx.A, '01-store');
}

// =====================================================================================================================
// 2 · Musterwelten: jede im Store öffnen
function samples() {
  const dir = path.join(PLAN, 'tests/fixtures/saves');
  const list = fs.readdirSync(dir).filter((f) => f.endsWith('.glimmertal.world')).sort().map((f) => ({ file: f, from: 'tests/fixtures/saves', text: fs.readFileSync(path.join(dir, f), 'utf8') }));
  const altwald = 'berichte/4i-store/2026-12-03-04/lindhain-altwald-0.8.glimmertal.world';   // Musterwelt der 0.8 (unit/6p)
  list.push({ file: path.basename(altwald), from: path.dirname(altwald), text: fs.readFileSync(path.join(PLAN, altwald), 'utf8') });
  return list;
}
async function stationMuster() {
  const [a, b] = [ctx.A, ctx.B];
  const out = [];
  for (const sample of samples()) {
    const state = decodeWorld(sample.text, codec);
    // Spätere Musterwelten tragen dieselbe Welt-ID wie ihr Ausgang (world-v2 aus world-v1, 0.95 aus 0.9). Der Import lehnt eine
    // vorhandene Welt ab: wie eine Spielerin erst die alte Welt in beiden Profilen löschen.
    for (const p of [a, b]) {
      const old = node(p, `.glim-world[data-world="${state.worldId}"]`);
      if (!await old.isVisible().catch(() => false)) continue;
      await old.locator('[data-act="remove-world"]').click();
      await old.locator('[data-act="remove-yes"]').click();
      await old.waitFor({ state: 'detached', timeout: 10000 });
    }
    await H.importWorld(a, sample.file, sample.text);
    const row = node(a, `.glim-world[data-world="${state.worldId}"]`);
    await row.waitFor({ timeout: 15000 });
    await H.openSaved(a, state.worldId);
    await pairUp(a, b);
    // Die Hofprobe (0.5) ist eine Kapitelwelt: Sie bekommt höchstens den Hof (Inhaltsstand 2), keine Geschichte (unit/6p)
    const special = !!state.records.story?.fadenprobe;
    const target = special ? 2 : CONTENT;
    if (!special) await both([a, b], (p) => wait(p, (d, c) => d.sim.readState().records.world?.info?.content === c, CONTENT, 20000));
    else await sleep(1500);   // eine Hebung auf den Hof käme mit den ersten Schritten der Gastgeberin
    const head = await synced(a, b);
    const content = await both([a, b], (p) => dbg(p, (d) => d.sim.readState().records.world?.info?.content ?? 1));
    const edits = state.blockEdits.map(({ pos, blockId }) => [pos, blockId]);
    const kept = await both([a, b], (p) => dbg(p, (d, list) => list.filter(([pos, id]) => d.block(...pos) !== id).length, edits));
    const story = await both([a, b], async (p) => {
      const r = await records(p);
      // Wer beim Faden stand, beginnt mit Inhaltsstand 6 bei der Saat (G6), alles andere bleibt Zeichen für Zeichen
      const due = (id, { votes, ...rec }) => (id === 'prolog' && rec.step === 'glimmerfaden' ? { ...rec, step: 'saat' } : votes ? { ...rec, votes } : rec);
      const same = (x) => JSON.stringify(Object.entries(x ?? {}).sort());
      return Object.keys(state.records.story ?? {}).filter((id) => same(r.story?.[id]) !== same(due(id, state.records.story[id])));
    });
    const lost = await both([a, b], async (p) => {
      const r = await records(p);
      const missing = [];
      for (const [actor, inv] of Object.entries(state.records.inventory ?? {})) {
        for (const [item, n] of Object.entries(inv.items ?? {})) if ((r.inventory?.[actor]?.items?.[item] ?? 0) < n) missing.push(`${actor}:${item}`);
      }
      return missing;
    });
    await loaded(a);
    await shot(a, `02-muster-${sample.file.replace('.glimmertal.world', '')}`);
    const ok = content[0] === content[1] && content.every((c) => (special ? c >= 1 && c <= 2 : c === CONTENT)) && head.worldId === state.worldId && head.rev >= state.rev && kept.every((n) => n === 0)
      && story.every((s) => s.length === 0) && lost.every((m) => m.length === 0);
    checks.check(`Musterwelt ${sample.file}: im Store importiert und zu zweit geöffnet, Inhaltsstand ${special ? `${content[0]} (Hofprobe: höchstens der Hof, keine Geschichte)` : CONTENT}, ${edits.length} eigene Bauten, Kapitel und Gepäck erhalten`,
      ok, JSON.stringify({ content, rev: [state.rev, head.rev], kept, story, lost: lost.map((m) => m.slice(0, 5)) }));
    out.push({ file: `${sample.from}/${sample.file}`, worldId: state.worldId, rev: state.rev, opened: head.rev, edits: edits.length, ok });
    await H.leave(b);
    await H.leave(a);
  }
  metrics.stations.muster = out;
  assert.ok(out.every((x) => x.ok), 'alle Musterwelten öffnen');
}

// =====================================================================================================================
// 3 · Neue Welt: Generator 3, Tageslänge 20, Namen
async function stationWelt() {
  const [a, b] = [ctx.A, ctx.B];
  await a.page.click(way('open'));
  await a.page.click(`${WIN} [data-field="day-length"] [data-day-length="20"]`);
  await a.page.fill(`${WIN} [data-field="world-name"]`, '7Q – Unser Tal');
  await a.page.click(`${WIN} [data-act="create"]`);
  await pairUp(a, b);
  ctx.host = a; ctx.guest = b;
  const head = await synced(a, b);
  ctx.worldId = head.worldId;
  ctx.actor.A = await H.actorOf(a);
  ctx.actor.B = await H.actorOf(b);
  const meta = await dbg(a, (d) => { const s = d.sim.readState(); return { seed: s.seed, generator: s.generator }; });
  const door = await anchorCell(a, 'weidenhang', 'door');
  const facts = await both([a, b], async (p) => {
    const r = await records(p);
    const pos = await dbg(p, (d) => [d.me().pos, d.other()?.pos]);
    return { generator: await dbg(p, (d) => d.sim.readState().generator), content: r.world.info.content, length: await dbg(p, (d) => d.dayLength()),
      prolog: r.story.prolog?.step, home: pos.every((q) => q && Math.hypot(q[0] - door[0], q[2] - door[2]) < 25) };
  });
  check(`Neue Welt aus dem Startmenü · Generator 3, Inhaltsstand ${CONTENT}, Tageslänge 20 auf beiden Geräten, beide am Hof, Bruchlandung beginnt`,
    facts.every((f) => f.generator === 3 && f.content === CONTENT && f.length === 20 && f.prolog === 'bruchlandung' && f.home), JSON.stringify({ meta, facts }));
  // Uhr: 20 Spielminuten je Sekunde bei einem Tag von einer Minute (7a: 10 → 2,0 · 14 → 1,43), bei 20 also 1,0
  const read = () => both([a, b], (p) => dbg(p, (d) => ({ minute: d.time().minute + (d.time().day - 1) * 1440, at: performance.now() })));
  const r0 = await read();
  await sleep(8000);
  const r1 = await read();
  const rate = r1.map((x, i) => (x.minute - r0[i].minute) / ((x.at - r0[i].at) / 1000));
  check('Tageslänge 20 · Uhr läuft auf beiden Geräten mit etwa 1,0 Spielminuten je Sekunde (langsamer als 1,43 bei 14)', rate.every((r) => r > 0.85 && r < 1.15),
    rate.map((r) => r.toFixed(2)).join(' / '));
  // Namen im Figuren-Editor
  await H.dress(a, { name: NAMES.a });
  await H.dress(b, { name: NAMES.b });
  const names = await both([a, b], (p) => until(p, (d) => { const n = Object.values(d.records().look ?? {}).map((x) => x?.name).filter(Boolean).sort(); return n.length === 2 ? n : null; }, null, 8000));
  for (const [p, q] of [[a, b], [b, a]]) {
    const other = await dbg(p, (d) => d.other()?.pos ?? null);
    if (other) await face(p, [other[0], other[1] + 1.6, other[2]]);
    await frames(p, 4);
  }
  const tags = await both([a, b], (p) => until(p, () => document.querySelector('.win[data-app="glimmer"] .glim-nametag:not([hidden])')?.textContent ?? null, null, 4000));
  check(`Namen · „${NAMES.a}“ und „${NAMES.b}“ im Figuren-Editor, jedes Gerät zeigt den Namen der anderen über ihrer Figur`,
    names.every((n) => n?.join() === [NAMES.a, NAMES.b].sort().join()) && tags[0] === NAMES.b && tags[1] === NAMES.a, JSON.stringify({ names, tags }));
  await shot(a, '03-neue-welt');
  metrics.stations.welt = { worldId: ctx.worldId, ...meta, rate, actors: ctx.actor };
}

// =====================================================================================================================
// 4 · Prolog (Ablauf wie 4i, Wege über die echten Weltzellen)
async function meet(pair, placeId, anchorId, near = [1, 1.8]) {
  const at = await anchorCell(pair[0], placeId, anchorId);
  await Promise.all(pair.map((p, i) => go(p, center(at), { near: near[i], log: metrics.walked })));
  return at;
}
async function agreeBoth(pair) {
  for (const p of pair) await agreeHere(p);
}
async function talkTo(p, personId) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const person = await dbg(p, (d, id) => d.people().find((e) => e.id === id) ?? null, personId);
    assert.ok(person, `${personId} ist im Dorf`);
    const spots = await H.standNear(p, person.pos.map(Math.floor), { min: 1, max: 3 });
    if (spots[attempt % Math.max(1, spots.length)]) await go(p, spots[attempt % spots.length], { log: metrics.walked }).catch(() => {});
    const now = await dbg(p, (d, id) => d.people().find((e) => e.id === id)?.pos, personId);
    await face(p, [now[0], now[1] + 1.1, now[2]]);
    if (await until(p, (d, id) => d.use()?.panel === 'village' && d.use().personId === id, personId, 2500)) {
      await p.page.keyboard.press('KeyQ');
      await node(p, '[data-view="village"]:not([hidden])').waitFor();
      return;
    }
  }
  throw new Error(`${personId} nicht im Blick`);
}
const village = '[data-view="village"]:not([hidden])';
async function closeVillage(p) {
  await node(p, `${village} [data-act="close"]`).click();
  await node(p, village).waitFor({ state: 'hidden' });
}

async function stationProlog() {
  const pair = pairOf();
  const [a, b] = pair;
  const hofMusic = await music('prolog-hof', 'hof');
  await agreeBoth(pair);
  await deed(pair, 'prolog', 'saat');
  await meet(pair, 'lindhain', 'market', [2, 2.5]);
  const villageMusic = await music('prolog-dorf', 'lindhain');
  check('Musik je Ort · Hof und Lindhain klingen auf beiden Geräten nach ihrem Ort', hofMusic && villageMusic, JSON.stringify(metrics.music));
  await talkTo(a, 'hedda');
  for (const event of ['village.quest.accept', 'village.quest.complete']) {
    await confirmed(a, () => node(a, `${village} [data-key^="${event}:"]`).click());
  }
  await shot(a, '04-hedda');
  await closeVillage(a);
  await meet(pair, 'lindhain', 'market', [2, 2.5]);
  await agreeBoth(pair);
  await step(pair, 'prolog', 'glimmerfaden');
  await evening(pair, helper);
  await meet(pair, 'weidenhang', 'path.start');
  await agreeBoth(pair);
  await step(pair, 'prolog', 'frei');
  for (const p of pair) assert.ok((await records(p)).ability?.thread, 'Glimmerfaden');
  const r = await records(b);
  check('Prolog · Bruchlandung, erste Saat, Heddas Auftrag, Ankunft und am Abend der Glimmerfaden über „Benutzen“ und Gespräch, auf beiden Geräten', r.villageQuest?.hedda?.stage === 'completed',
    JSON.stringify(r.story.prolog));
  // Kleidung: das Andenken an die Bruchlandung (Fliegerbrille) ist jetzt offen
  await H.dress(a, { pick: { extra: 'fliegerbrille' } });
  const worn = await both(pair, (p) => until(p, (d, id) => d.records().look?.[id]?.extra === 'fliegerbrille', ctx.actor.A, 6000));
  await portrait(b, '04-fliegerbrille');
  check('Kleidung · nach dem Prolog trägt Lena die Fliegerbrille, beide Geräte sehen sie', worn.every(Boolean));
}

/** Bild der anderen Figur aus der Ich-Sicht (sonst verdeckt die eigene Figur sie, wie 7a bei den Steinhälften). */
async function portrait(p, label) {
  // ein paar Schritte Abstand, damit die ganze Figur der anderen ins Bild passt
  const [me, there] = await dbg(p, (d) => [d.me().pos, d.other()?.pos]);
  const dx = me[0] - there[0], dz = me[2] - there[2], n = Math.hypot(dx, dz) || 1;
  if (n < 2.8) await go(p, [there[0] + (dx / n) * 3.2, me[1], there[2] + (dz / n) * 3.2], { near: 0.8 }).catch(() => {});
  const other = await dbg(p, (d) => d.other()?.pos);
  await dbg(p, (d) => d.stage.camera.setMode('first'));
  await frames(p, 3);
  await face(p, [other[0], other[1] + 1.3, other[2]]);
  await frames(p, 6);
  await shot(p, label);
  await dbg(p, (d) => d.stage.camera.setMode('shoulder'));
}

// =====================================================================================================================
// 5 · Beet, Möhrensaft, Stärke „Flinke Füße“
const waterNear = (p) => dbg(p, (d) => {
  const [x, y, z] = d.me().pos.map(Math.floor);
  let best = null;
  for (let i = -24; i <= 24; i++) for (let k = -24; k <= 24; k++) for (const h of [-2, -1, 0]) {
    const c = [x + i, y + h, z + k];
    if (d.block(...c) !== 'block.water' || d.block(c[0], c[1] + 1, c[2]) !== 'block.air') continue;
    const dist = Math.hypot(i, k);
    if (!best || dist < best.dist) best = { c, dist };
  }
  return best?.c ?? null;
});
/** Standplatz mit n Rasenzellen in Reichweite, fern vom Wasser (wie 7a). → { stand, cells } */
const bedSite = (p, n) => dbg(p, (d, n) => {
  const [x0, y, z0] = d.me().pos.map(Math.floor);
  const wet = (c) => { for (let i = -3; i <= 3; i++) for (let k = -3; k <= 3; k++) for (const h of [-1, 0, 1]) { const q = [c[0] + i, c[1] + h, c[2] + k]; if (d.block(...q) === 'block.water' || d.waterAt(...q) > 0) return true; } return false; };
  const free = (x, z) => d.block(x, y, z) === 'block.air' && d.block(x, y + 1, z) === 'block.air' && d.blocks.list[d.world.getIndex(x, y - 1, z)]?.solid;
  const around = [];
  for (let r = 0; r <= 16; r++) for (let i = -r; i <= r; i++) for (let k = -r; k <= r; k++) if (Math.max(Math.abs(i), Math.abs(k)) === r) around.push([x0 + i, z0 + k]);
  for (const [x, z] of around) {
    if (!free(x, z) || wet([x, y - 1, z])) continue;
    const cells = [];
    for (const [dx, dz] of [[0, -2], [1, -2], [-1, -2], [0, 2], [1, 2], [-1, 2], [2, 0], [-2, 0]]) {
      const c = [x + dx, y - 1, z + dz];
      if (d.block(...c) === 'block.grass' && free(c[0], c[2]) && !wet(c) && !cells.some((o) => Math.abs(o[0] - c[0]) + Math.abs(o[2] - c[2]) < 2)) cells.push(c);
      if (cells.length === n) return { stand: [x + 0.5, y, z + 0.5], cells };
    }
  }
  return null;
}, n);
async function fillCan(p) {
  const pond = await waterNear(p);
  assert.ok(pond, 'Wasser in der Nähe');
  const spots = await H.standNear(p, [pond[0], pond[1] + 1, pond[2]], { min: 1, max: 3 });
  let filled = false;
  for (const spot of spots.slice(0, 6)) {
    if (!await go(p, spot, { log: metrics.walked }).then(() => true, () => false)) continue;
    await hold(p, 'item.tool.can.wood');
    await face(p, [pond[0] + 0.5, pond[1] + 0.9, pond[2] + 0.5]);
    if (await until(p, (d) => d.use()?.kind === 'can.fill', null, 2500)) { await confirmed(p, () => p.page.keyboard.press('KeyQ')); filled = true; break; }
  }
  assert.ok(filled, 'Kanne gefüllt');
}
async function waterCells(p, cells) {
  await hold(p, 'item.tool.can.wood');
  const done = [];
  for (const c of cells) {
    await face(p, [c[0] + 0.5, c[1] + 0.9, c[2] + 0.5]);
    const u = await until(p, (d, c) => { const u = d.use(); return (u?.kind === 'farm.water' && u.payload.pos.join() === c.join()) || (u?.none && d.target()?.hit?.join() === c.join()) ? u : null; }, c, 3000);
    if (u?.kind === 'farm.water') { await confirmed(p, () => p.page.keyboard.press('KeyQ')); done.push('gegossen'); } else done.push(u?.none ? 'nass' : 'kein Ziel');
  }
  return done;
}
async function sow(pair, p, { cells, seed, fertilize = false }) {
  await hold(p, 'item.tool.hoe.wood');
  for (const c of cells) await H.useOn(p, c, 'farm.till');
  await hold(p, seed);
  for (const c of cells) await H.useOn(p, c, 'farm.sow');
  if (fertilize) {
    await hold(p, 'item.fertilizer');
    for (const c of cells) await H.useOn(p, c, 'farm.fertilize');
  }
  await waterCells(p, cells);
}
const cropAt = async (p, cell) => (await records(p)).field?.[cell.join(',')]?.crop ?? null;
/** Morgen für Morgen gießen, bis alle Zellen reif sind. → Tag */
async function growUntilRipe(pair, p, cells, { maxDays = 9 } = {}) {
  let dayNo = await dbg(p, (d) => d.time().day);
  for (let n = 0; n < maxDays; n++) {
    dayNo += 1;
    await clockTo(pair, ctx.host, dayNo, 8);
    const crops = await Promise.all(cells.map((c) => cropAt(p, c)));
    if (crops.every((c) => c?.ripe)) return dayNo;
    note(`Tag ${dayNo}: ${crops.map((c) => (c?.ripe ? 'reif' : c?.dead ? 'welk' : `wächst ${c?.days ?? 0}`)).join(', ')} · ${(await waterCells(p, cells)).join(', ')}`);
  }
  throw new Error(`nicht reif nach ${maxDays} Tagen: ${JSON.stringify(await Promise.all(cells.map((c) => cropAt(p, c))))}`);
}
/** Läuft dt Millisekunden mit gehaltener W-Taste in Richtung yaw und misst den Weg. */
async function dash(p, ms) {
  const before = await dbg(p, (d) => d.me().pos);
  await p.page.keyboard.down('KeyW');
  await sleep(ms);
  await p.page.keyboard.up('KeyW');
  await sleep(300);
  const after = await dbg(p, (d) => d.me().pos);
  return Math.hypot(after[0] - before[0], after[2] - before[2]);
}
/** Richtung mit einer langen, freien, ebenen Bahn vor der Figur. → yaw oder null */
const freeLane = (p, len) => dbg(p, (d, len) => {
  const [x, y, z] = d.me().pos;
  for (let a = 0; a < 16; a++) {
    const yaw = (a / 16) * Math.PI * 2;
    const dx = -Math.sin(yaw), dz = -Math.cos(yaw);
    let ok = true;
    for (let t = 0.5; t <= len && ok; t += 0.25) for (const s of [-0.4, 0, 0.4]) {
      const cx = Math.floor(x + dx * t + dz * s), cz = Math.floor(z + dz * t - dx * s), cy = Math.floor(y + 0.01);
      if (!d.blocks.list[d.world.getIndex(cx, cy - 1, cz)]?.solid || d.block(cx, cy, cz) !== 'block.air' || d.block(cx, cy + 1, cz) !== 'block.air') ok = false;
    }
    if (ok) return yaw;
  }
  return null;
}, len);
async function speedOf(p) {
  const yaw = await freeLane(p, 12);
  if (yaw === null) return null;
  await dbg(p, (d, y) => d.look(y, 0), yaw);
  return (await dash(p, 1500)) / 1.5;
}

async function stationBeet() {
  const pair = pairOf();
  const [a, b] = pair;
  const door = await anchorCell(a, 'weidenhang', 'door');
  await go(a, center([door[0] + 2, door[1], door[2] + 6]), { near: 3, log: metrics.walked }).catch((e) => note(`Weg zum Hof: ${e.message}`));
  await fillCan(a);
  const site = await bedSite(a, 2);
  assert.ok(site, 'zwei freie Rasenzellen für das Beet');
  await go(a, site.stand, { log: metrics.walked });
  await sow(pair, a, { cells: site.cells, seed: 'item.seed.carrot' });
  const sown = await both(pair, async (p) => (await Promise.all(site.cells.map((c) => cropAt(p, c)))).map((c) => c?.id));
  check('Beet · zwei Möhren gehackt, gesät und gegossen, auf beiden Geräten', sown.every((s) => s.join() === 'crop.carrot,crop.carrot'), JSON.stringify(sown));
  await face(a, [site.cells[0][0] + 0.5, site.cells[0][1] + 0.5, site.cells[0][2] + 0.5]);
  await shot(a, '05-beet');
  helper('Uhr der Gastgeberin von Morgen zu Morgen vorgestellt (Möhren wachsen vier Tage)');
  const ripeDay = await growUntilRipe(pair, a, site.cells);
  await hold(a, 'item.tool.hoe.wood');
  const carrots0 = await dbg(a, (d) => d.items()['item.crop.carrot'] || 0);
  for (const c of site.cells) await H.useOn(a, c, 'farm.harvest');
  const carrots = await dbg(a, (d) => d.items()['item.crop.carrot'] || 0);
  check(`Beet · Möhren am Morgen von Tag ${ripeDay} reif und geerntet`, carrots >= carrots0 + 2, `${carrots0} → ${carrots}`);
  ctx.day = ripeDay;
  // Möhrensaft von Hand (neues Gericht aus 7G) und trinken
  await H.craftByHand(a, 'recipe.food.carrot_juice');
  const juice = await dbg(a, (d) => d.items()['item.food.carrot_juice'] || 0);
  check('Küche · Möhrensaft von Hand hergestellt (zwei Möhren)', juice >= 1, String(juice));
  const slowB = await speedOf(b);
  const slowA = await speedOf(a);
  await hold(a, 'item.food.carrot_juice');
  const [x0, , z0] = await dbg(a, (d) => d.me().pos);
  await face(a, [x0, 60, z0 + 0.3]);
  await H.useOn(a, null, 'food.eat');
  const buffs = await both(pair, (p) => until(p, (d, id) => d.records().buff?.[id] ?? null, ctx.actor.A, 5000));
  const pill = await until(a, () => { const e = document.querySelector('.win[data-app="glimmer"] [data-glim-buff]'); return e && !e.hidden ? { ...e.dataset, text: e.textContent.trim() } : null; }, null, 4000);
  await face(a, [site.cells[0][0] + 0.5, site.cells[0][1] + 0.5, site.cells[0][2] + 0.5]);
  await frames(a, 4);
  await shot(a, '05-flinke-fuesse');
  const fastA = await speedOf(a);
  const fastB = await speedOf(b);
  metrics.stations.beet = { site, ripeDay, juice, buffs, pill, speed: { slowA, slowB, fastA, fastB } };
  check('Stärke „Flinke Füße“ · Möhrensaft getrunken, Stärke auf beiden Geräten, HUD mit Restzeit, Lena läuft schneller',
    buffs.every((x) => x?.kind === 'speed') && buffs[0].until === buffs[1].until && pill?.kind === 'speed' && /^Flinke Füße · \d+:\d\d$/.test(pill.text)
    && fastA > slowA * 1.15 && fastA > fastB * 1.15, JSON.stringify({ pill: pill?.text, speed: metrics.stations.beet.speed }));
}

// =====================================================================================================================
// 6 · Altwald (Ablauf wie 4i: Stein, Brücke, Schrein mit Faden, friedlicher Wächter, Formstab)
async function ensurePeaceful(pair, p, on) {
  if (((await records(p)).storySettings?.main?.peaceful ?? false) === on) return;
  await journalAction(p, 'peaceful');
  for (const q of pair) assert.ok(await wait(q, (d, v) => d.records().storySettings?.main?.peaceful === v, on), `Friedlich ${on}`);
}
async function stationAltwald() {
  const pair = pairOf();
  const [a, b] = pair;
  const jorin = [await visit(pair, 'altwald', 'auftakt', { note: helper })];
  await meet(pair, 'altwald', 'story-stein');
  const forest = await music('altwald', 'altwald');
  await agreeBoth(pair);
  await step(pair, 'altwald', 'bruecke');
  await meet(pair, 'altwald', 'bruecke', [1.5, 2.5]);
  const planks = await both(pair, (p) => dbg(p, (d) => d.items()['block.plank'] || 0));
  await agreeBoth(pair);
  await step(pair, 'altwald', 'schrein');
  const after = await both(pair, (p) => dbg(p, (d) => d.items()['block.plank'] || 0));
  check('Altwald · Brücke mit je fünf Planken repariert', after.every((n, i) => n === planks[i] - 5), `${planks} → ${after}`);
  const shrine = await meet(pair, 'altwald', 'schrein', [1, 1.8]);
  await face(a, [shrine[0] + 0.5, shrine[1] - 0.05, shrine[2] + 1.5]);
  assert.ok(await until(a, (d, cell) => d.target()?.hit?.join() === cell.join(), [shrine[0], shrine[1] - 1, shrine[2] + 1], 8000), 'Blick auf den Boden am Tor');
  await confirmed(a, () => a.page.keyboard.press('KeyT'));
  assert.ok(await dbg(a, (d) => d.thread()), 'Faden hält');
  await shot(a, '06-schrein-faden');
  await agreeHere(b);
  await agreeHere(a);
  await step(pair, 'altwald', 'waechter');
  await meet(pair, 'altwald', 'waechter');
  await ensurePeaceful(pair, b, true);
  await journalAction(a, 'riddle-verbinden');
  await journalAction(b, 'riddle-verbinden');
  await calmDown(pair, 'altwald');
  await step(pair, 'altwald', 'gabe');
  await agreeBoth(pair);
  await deed(pair, 'altwald', 'probe', { note: helper });
  const gifts = await both(pair, async (p) => (await records(p)).ability?.formstab);
  await shot(b, '06-altwald-frei');
  check('Altwald · Stein, Brücke, Schrein mit gehaltenem Faden, friedlicher Wurzelwächter, Formstab für beide, Musik des Altwalds',
    gifts.every((g) => g?.from === 'altwald') && forest, JSON.stringify(gifts));
  jorin.push(await visit(pair, 'altwald', 'heimkehr', { by: b, note: helper }));
  check('Altwald · beginnt und endet bei Jorin, mit zwei verschiedenen Sätzen', !!jorin[0] && !!jorin[1] && jorin[0] !== jorin[1], JSON.stringify(jorin));
}

// =====================================================================================================================
// Rollenwechsel: gemeinsam sichern, beide ins Menü, die andere öffnet
async function roleSwitch(label) {
  const [host, guest] = pairOf();
  const worldId = ctx.worldId;
  const binding = await both([ctx.A, ctx.B], (p) => H.actorOf(p));
  const before = await records(host);
  const edits = await dbg(host, (d) => d.sim.readState().blockEdits.length);
  const head = await saveNow();
  await H.leave(host);
  await H.leave(guest);
  const shelf = await both([host, guest], (p) => H.shelved(p, worldId));
  await H.openSaved(guest, worldId);
  assert.ok(await stateIs(guest, 'lobby'));
  const stored = await ses(guest, async (s) => { const st = await s.net.store.exportState(); return { rev: st.rev, hash: await s.net.store.hash(st) }; });
  await pairUp(guest, host);
  ctx.host = guest; ctx.guest = host;
  assert.equal(await H.role(ctx.host), 'host');
  const resumed = await synced(ctx.host, ctx.guest);
  const after = await both(pairOf(), (p) => records(p));
  const same = (k) => after.every((r) => JSON.stringify(r[k]) === JSON.stringify(before[k]));
  const edits2 = await both(pairOf(), (p) => dbg(p, (d) => d.sim.readState().blockEdits.length));
  const sameShelf = shelf.every((h) => h && h.hash === shelf[0].hash && h.rev === shelf[0].rev);
  const bound = JSON.stringify(await both([ctx.A, ctx.B], (p) => H.actorOf(p))) === JSON.stringify(binding);
  check(`Rollenwechsel ${label} · ${nameOf(ctx.host)} öffnet als Gastgeberin denselben Fingerabdruck, Figuren gebunden, Kapitel, Gaben, Inventare und Bauten gleich`,
    sameShelf && stored.hash === shelf[0].hash && shelf[0].rev >= head.rev && bound && ['story', 'ability', 'inventory', 'look'].every(same)
    && edits2.every((n) => n === edits), `gesichert ${head.rev}/${head.hash.slice(0, 12)}, A ${shelf[0]?.rev}/${shelf[0]?.hash?.slice(0, 12)}, `
    + `B ${shelf[1]?.rev}/${shelf[1]?.hash?.slice(0, 12)}, geöffnet ${stored.rev}, laufend ${resumed.rev}, Bauten ${edits}/${edits2}`);
  metrics.stations[label] = { head, shelf, stored, resumed, host: nameOf(ctx.host) };
}

// =====================================================================================================================
// 8–10 · Spiegelsee, Kammgebirge, Dämmermoor (Ablauf wie 5i: Start, Stationen, Gatter, friedlicher Wächter, Gabe)
async function mineOre(pair, chapter) {
  const [a] = pair;
  const vein = await anchorCell(a, chapter.id, 'erzader');
  // Die Treppe beginnt am hölzernen Sturz und fällt bis zum Fördergang ab (5i)
  await Promise.all(pair.map((p, i) => go(p, center(vein), { near: i ? 1.5 : 0.6, log: metrics.walked })));
  const ore = [vein[0] - 2, vein[1] + 1, vein[2]];
  await blocksAre(pair, [ore], 'block.ore_glimmer', 'Glimmererz');
  await face(a, [ore[0] + 0.9, ore[1] + 0.5, ore[2] + 0.5]);
  assert.ok(await until(a, (d, at) => d.target()?.hit?.join() === at.join(), ore, 8000), 'Erz im Blick');
  await confirmed(a, () => H.canvas(a).click());
  await blocksAre(pair, [ore], 'block.air', 'Erz abgebaut');
  await shot(a, '09-erzader');
  await agreeBoth(pair);
  await step(pair, chapter.id, 'winde');
}
const blocksAre = (pair, cells, wanted, what) => H.blocksAre(pair, cells, wanted, what);
async function region(chapterId, hooks = {}) {
  const chapter = (await import(mod(`glimmer/content/chapters/${chapterId}.js`))).default;
  const start = chapter.steps.find((s) => s.id === 'start');
  const stations = chapter.steps.find((s) => s.agree === 'stations');
  const fight = chapter.steps.find((s) => s.agree === 'encounter');
  const gift = chapter.steps.find((s) => s.then?.some(({ op }) => op === 'grant')).then[0].abilityId;
  let pair = pairOf();
  await visit(pair, chapter.id, 'auftakt', { note: helper });
  await meet(pair, start.mark.placeId, start.mark.anchorId);
  const tune = await music(chapterId, chapterId);
  await agreeBoth(pair);
  await step(pair, chapter.id, start.next);
  if (chapter.id === 'kammgebirge') await mineOre(pair, chapter);
  const west = await anchorCell(pair[0], stations.mark.placeId, stations.mark.anchorId);
  const east = await anchorCell(pair[1], stations.partnerMark.placeId, stations.partnerMark.anchorId);
  await Promise.all([go(pair[0], center(west), { log: metrics.walked }), go(pair[1], center(east), { log: metrics.walked })]);
  const gate = stations.then[0].offsets.map((offset) => offset.map((n, i) => n + west[i]));
  await blocksAre(pair, [gate[0]], stations.then[0].blockId, 'Gatter zu');
  await agreeHere(pair[0], 'mark');
  await step(pair, chapter.id, stations.id);
  await agreeHere(pair[1], 'partnerMark');
  await step(pair, chapter.id, fight.id);
  await blocksAre(pair, gate, 'block.air', 'Gatter offen');
  await meet(pair, fight.mark.placeId, fight.mark.anchorId);
  await ensurePeaceful(pair, pair[0], true);
  if (hooks.beforeRiddle) { await hooks.beforeRiddle(chapter, fight); pair = pairOf(); }
  else await journalAction(pair[0], `riddle-${fight.encounter.answer}`);
  await journalAction(pair[1], `riddle-${fight.encounter.answer}`);
  await calmDown(pair, chapter.id);
  await step(pair, chapter.id, fight.next);
  if (hooks.firstAgree) { await hooks.firstAgree(chapter, gift); pair = pairOf(); }
  else await agreeBoth(pair);
  await step(pair, chapter.id, 'probe');
  const got = await both(pair, async (p) => { const r = await records(p); return { gift: r.ability?.[gift], gabe: r.story[chapter.id].done.filter((x) => x === 'gabe').length }; });
  await shot(pair[0], `${String(STATIONS.indexOf(chapterId === 'daemmermoor' ? 'moor' : chapterId) + 1).padStart(2, '0')}-${chapterId}`);
  check(`${chapter.name} · Start, beide Stationen, Gatter, friedlicher Wächter, ${gift} genau einmal für beide, Musik des Orts`,
    got.every((g) => g.gift?.from === chapter.id && g.gabe === 1) && tune, JSON.stringify({ got, music: metrics.music[chapterId] }));
  await deed(pair, chapter.id, 'probe', { by: pair[1], note: helper });
  await visit(pair, chapter.id, 'heimkehr', { by: pair[1], note: helper });
  check(`${chapter.name} · beginnt und endet bei einem Menschen aus Lindhain`, (await both(pair, records)).every((r) => r.story[chapter.id].step === 'frei'));
}

/** Gast schließt die App nach der ersten Zustimmung der Gastgeberin; die Welt hält an, der Gast tritt neu bei. */
async function guestCloses(chapter, gift) {
  const [host, guest] = pairOf();
  await agreeHere(host);
  const hostId = await H.actorOf(host);
  const voted = await wait(guest, (d, [ch, id]) => JSON.stringify(d.records().story?.[ch]?.votes ?? {}).includes(id), [chapter.id, hostId], 10000);
  assert.ok(voted, 'erste Zustimmung auf beiden Geräten');
  await closeApp(guest.page);
  const paused = await stateIs(host, 'paused', 20000);
  const tick0 = await dbg(host, (d) => d.tick());
  await sleep(2500);
  const tick1 = await dbg(host, (d) => d.tick());
  await shot(host, '08-unterbrechung-gastgeberin');
  const before = await records(host);
  check('Unterbrechung · Gast schließt die App nach der ersten Zustimmung, die Welt der Gastgeberin hält an (Uhr steht)', paused && tick0 === tick1,
    `Takt ${tick0} → ${tick1}`);
  await host.page.locator(panel('again')).click();
  await storeInstall(guest.page);
  await pairUp(host, guest);
  await synced(host, guest);
  const kept = await records(guest);
  const stillVoted = JSON.stringify(kept.story[chapter.id].votes ?? {}).includes(hostId) && kept.story[chapter.id].step === 'gabe' && !kept.ability?.[gift];
  await agreeHere(guest);
  await step([host, guest], chapter.id, 'probe');
  const after = await both([host, guest], (p) => records(p));
  const onlyGift = after.every((r) => JSON.stringify(Object.keys(r.ability).sort()) === JSON.stringify([...Object.keys(before.ability), gift].sort()));
  check('Unterbrechung · nach dem Neubeitritt steht die erste Zustimmung noch, erst die zweite gibt die Gabe, genau einmal',
    stillVoted && onlyGift, JSON.stringify({ votes: kept.story[chapter.id].votes, ability: Object.keys(after[0].ability) }));
  metrics.stations.unterbrechung = { chapter: chapter.id, tick: [tick0, tick1] };
}

/** Gastgeberin schließt die App ohne gemeinsames Sichern, mitten im Wächterrätsel. */
async function hostCloses(chapter, fight) {
  const [host, guest] = pairOf();
  await journalAction(host, `riddle-${fight.encounter.answer}`);
  const hostId = await H.actorOf(host);
  assert.ok(await wait(guest, (d, [ch, id]) => JSON.stringify(d.records().story?.[ch] ?? {}).includes(id), [chapter.id, hostId], 10000),
    'Antwort der Gastgeberin auf beiden Geräten');
  const live = await synced(host, guest);
  const before = await records(guest);
  const confirmedBefore = await H.shelved(guest, ctx.worldId);
  await closeApp(host.page);
  const paused = await stateIs(guest, 'paused', 20000);
  await sleep(1500);
  // Beim Anhalten schreibt der Gast seinen laufenden Stand (session.js pause → keep). Das ist sein letzter gesicherter Stand.
  const kept = await H.shelved(guest, ctx.worldId);
  const guestLive = await liveHead(guest);
  await shot(guest, '10-gastgeberin-weg');
  check('Gastgeberin schließt ohne Sichern · der Gast hält an und behält seinen letzten Stand (laufender Kopf, nicht älter als der gemeinsame)',
    paused && kept?.rev === guestLive?.rev && kept.hash === guestLive.hash && kept.rev >= live.rev,
    JSON.stringify({ live: [live.rev, live.hash.slice(0, 12)], guest: guestLive && [guestLive.rev, guestLive.hash.slice(0, 12)], kept: kept && [kept.rev, kept.hash.slice(0, 12)], confirmedBefore: confirmedBefore?.confirmed?.rev }));
  await storeInstall(host.page);
  await H.openSaved(host, ctx.worldId);
  assert.ok(await stateIs(host, 'lobby'));
  const shelf = await H.shelved(host, ctx.worldId);
  await guest.page.locator(panel('again')).click();
  const link = await connect(host, guest);
  assert.ok(link.ok, 'wieder verbunden');
  metrics.connections.push(link.ms);
  const again = await synced(host, guest);
  const after = await both([host, guest], (p) => records(p));
  const same = (k) => after.every((r) => JSON.stringify(r[k]) === JSON.stringify(before[k]));
  check('Gastgeberin schließt ohne Sichern · Abgleich bringt beide zusammen, Kapitel, Antwort, Gaben und Gepäck weder doppelt noch verloren',
    same('story') && same('ability') && same('inventory') && again.rev >= live.rev,
    JSON.stringify({ hostShelf: shelf && [shelf.rev, shelf.hash.slice(0, 12)], live: live.rev, again: again.rev, story: after[0].story[chapter.id] }));
  metrics.stations.gastgeberinWeg = { live, kept, hostShelf: shelf, again };
}

// =====================================================================================================================
// 11 · Prüfhilfe Material: das zweite Stück Stoff für die Ballonreparatur (das erste kommt aus dem Kammgebirge, H2), Glimmerbeere, Dünger
const KIT = { 'item.cloth': 1, 'item.seed.glimmerberry': 1, 'item.crop.glimmerberry': 1, 'item.fertilizer': 2 };
async function stationMaterial() {
  const [host, guest] = pairOf();
  await saveNow();
  await H.leave(guest);
  await H.leave(host);
  const text = await H.exportShelf(host, ctx.worldId);
  const state = decodeWorld(text, codec);
  const inv = state.records.inventory[ctx.actor.A];
  for (const [id, n] of Object.entries(KIT)) inv.items[id] = (inv.items[id] ?? 0) + n;
  const next = encodeWorld(state);
  const heads = await both([host, guest], (p) => H.replaceWorld(p, next));
  helper(`Lena erhält ${Object.entries(KIT).map(([id, n]) => `${n} × ${id}`).join(', ')} (Welt in beiden Bibliotheken ersetzt, Revision ${state.rev})`);
  await H.openSaved(host, ctx.worldId);
  await pairUp(host, guest);
  await synced(host, guest);
  const items = await both([host, guest], (p) => H.inventoryOf(p, ctx.actor.A));
  check('Prüfhilfe Material · gleiche Datei in beiden Bibliotheken, Gastgeberin öffnet, beide sehen das Gepäck',
    heads[0].hash === heads[1].hash && items.every((it) => Object.entries(KIT).every(([id, n]) => (it[id] ?? 0) >= n)), JSON.stringify(heads));
}

// =====================================================================================================================
// 12 · Finale (Ablauf wie 6i, friedlich), Abspann mit Namen
const { BALLOON_REPAIR, CROWN_LEAVES, STORM_WALL_A, STORM_WALL_B } = await import(mod('glimmer/content/places/himmelsinseln.js'));
const offset = (base, list) => list.map((o) => o.map((n, i) => n + base[i]));
async function intoBasket(pair, anchorId) {
  const c = await anchorCell(pair[0], 'himmelsinseln', anchorId);
  await Promise.all([go(pair[0], [c[0] - 0.5, c[1], c[2] + 0.5], { log: metrics.walked }), go(pair[1], [c[0] + 1.5, c[1], c[2] + 0.5], { log: metrics.walked })]);
  return c;
}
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
    assert.ok(ok, `Fahrt ${from} → ${to}`);
  }
  return use;
}
async function stationFinale() {
  const pair = pairOf();
  const [a, b] = pair;
  const actorIds = [ctx.actor.A, ctx.actor.B];
  for (const p of pair) await H.watchCredits(p);       // App-Fenster sind seit den Unterbrechungen neu
  for (const p of pair) assert.equal((await records(p)).storySettings?.main?.peaceful, true, 'Friedlich an');
  await visit(pair, 'finale', 'auftakt', { note: helper });
  const stone = await anchorCell(a, 'himmelsinseln', 'story-stein');
  await Promise.all([go(a, center(stone), { near: 1, log: metrics.walked }), go(b, center(stone), { near: 1.6, log: metrics.walked })]);
  await shot(a, '12-ballonwiese');
  await agreeBoth(pair);
  await step(pair, 'finale', 'ballon');
  const basket = await intoBasket(pair, 'korb-tal');
  await agreeBoth(pair);
  await step(pair, 'finale', 'aufstieg');
  await blocksAre(pair, offset(basket, BALLOON_REPAIR.tears), 'block.envelope', 'Hülle geflickt');
  await blocksAre(pair, offset(basket, BALLOON_REPAIR.gaps), 'block.plank', 'Korb geschlossen');
  const cloth = await both(pair, (p) => H.inventoryOf(p, ctx.actor.A).then((it) => it['item.cloth'] ?? 0));
  check('Finale · Ballon mit zwei Stoff und je drei Planken geflickt', cloth.every((n) => n === 0), JSON.stringify(cloth));
  await useAt(a, [basket[0], basket[1] - 1, basket[2]], 'story.agree');
  await useAt(b, [basket[0], basket[1] - 1, basket[2]], 'story.agree');
  await step(pair, 'finale', 'inseln');
  const top = await anchorCell(a, 'himmelsinseln', 'korb-inseln');
  for (const p of pair) {
    assert.ok(await wait(p, (d, c) => Math.hypot(d.me().pos[0] - c[0] - 0.5, d.me().pos[2] - c[2] - 0.5) < 2.5 && Math.abs(d.me().pos[1] - c[1]) < 0.8, top), 'beide im Landekorb');
  }
  const islands = await music('himmelsinseln', 'himmelsinseln');
  await shot(b, '12-landekorb');
  const north = await anchorCell(a, 'himmelsinseln', 'harfe-nord');
  const south = await anchorCell(a, 'himmelsinseln', 'harfe-sued');
  await Promise.all([go(a, center(north), { log: metrics.walked }), go(b, center(south), { log: metrics.walked })]);
  await agreeHere(a, 'mark');
  await step(pair, 'finale', 'inseln');
  await agreeHere(b, 'partnerMark');
  await step(pair, 'finale', 'krone');
  await blocksAre(pair, offset(north, STORM_WALL_A), 'block.air', 'Sturmwand A offen');
  const guard = await anchorCell(a, 'himmelsinseln', 'waechter');
  await Promise.all([go(a, center(guard), { log: metrics.walked }), go(b, [guard[0] - 0.5, guard[1], guard[2] + 1.5], { log: metrics.walked })]);
  await journalAction(a, 'riddle-zusammenstehen');
  await journalAction(b, 'riddle-zusammenstehen');
  await calmDown(pair, 'finale');
  await step(pair, 'finale', 'vereint');
  await blocksAre(pair, offset(guard, STORM_WALL_B), 'block.air', 'Sturmwand B offen');
  const plaza = await anchorCell(a, 'himmelsinseln', 'kronenplatz');
  const heart = await anchorCell(a, 'himmelsinseln', 'herz');
  await Promise.all([go(a, center(plaza), { log: metrics.walked }), go(b, [plaza[0] - 0.5, plaza[1], plaza[2] + 0.5], { log: metrics.walked })]);
  await aimCell(a, heart, heart.map((v) => v + 0.5));
  await confirmed(a, () => a.page.keyboard.press('KeyT'));
  await agreeBoth(pair);
  await step(pair, 'finale', 'gabe');
  await blocksAre(pair, offset(heart, CROWN_LEAVES), 'block.crown_glow', 'Krone leuchtet');
  await lookAt(a, [heart[0] + 0.5, heart[1] + 5, heart[2] + 0.5]);
  await shot(a, '12-krone');
  await agreeBoth(pair);
  await step(pair, 'finale', 'abspann');
  // Abspann auf beiden Geräten, A liest bis zum Ende, B überspringt
  const credits = (p) => node(p, '[data-view="credits"]');
  for (const p of pair) await node(p, '[data-view="credits"][data-open="true"]').waitFor({ timeout: 30000 });
  const tune = await music('abspann', 'abspann');
  const seen = new Set();
  let figures = '';
  for (let i = 0; i < 24; i++) {
    const key = await credits(a).getAttribute('data-key');
    seen.add(key);
    if (key === 'figures') { await a.page.waitForTimeout(1200); figures = await credits(a).innerText(); await shot(a, '12-abspann-namen'); }
    if (key === 'thanks') break;
    await credits(a).locator('[data-act="next"]').click();
  }
  await confirmed(a, () => credits(a).locator('[data-act="next"]').click());
  await confirmed(b, () => credits(b).locator('[data-act="skip"]').click());
  await step(pair, 'finale', 'frei');
  await step(pair, 'folgejahr', 'jahr');
  const counted = await both(pair, (p) => creditsSeen(p));
  check(`Abspann · auf beiden Geräten genau einmal, Seite der Figuren nennt „${NAMES.a}“ und „${NAMES.b}“, Musik des Abspanns`,
    figures.includes(NAMES.a) && figures.includes(NAMES.b) && seen.has('thanks') && counted.every((c) => JSON.stringify(c) === '["true"]') && tune,
    JSON.stringify({ pages: [...seen], counted, figures: figures.replace(/\s+/g, ' ').slice(0, 120) }));
  const r = await records(a);
  check('Finale · Ballon, Fahrt, Harfen, friedlicher Sturmwächter, Faden zum Herz, Krone, Freies Formen, Folgejahr beginnt, Musik der Himmelsinseln',
    r.ability.freiform?.from === 'finale' && r.story.finale.step === 'frei' && islands, JSON.stringify(r.story.finale));
}

// =====================================================================================================================
// 14 · Freies Formen am Hof (Ablauf wie 6i)
const { blueprintCells } = await import(mod('glimmer/sim/building.js'));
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
const rightClick = (p) => H.canvas(p).click({ button: 'right' });
async function placeBlock(p, cell) {
  const below = [cell[0], cell[1] - 1, cell[2]];
  await aimCell(p, below, [below[0] + 0.5, below[1] + 0.95, below[2] + 0.5]);
  assert.ok(await wait(p, (d, c) => d.target()?.adjacent?.join() === c.join() && d.target().canPlace, cell, 8000), `Zelle ${cell} zum Setzen`);
  await confirmed(p, () => rightClick(p));
}
async function settled(p) {
  await wait(p, (d) => { const s = d.stats(); return s.queued === 0 && s.pendingJobs === 0; }, null, 20000);
  await p.page.waitForTimeout(500);
}
async function stationFormen() {
  const pair = pairOf();
  const [a, b] = pair;
  await intoBasket(pair, 'korb-inseln');
  await ride(pair, a, 'korb-inseln', 'korb-tal');
  const site = await findSite(a);
  const { ox, oz } = site;
  await Promise.all([go(a, [ox + 1.5, 20, oz + 3.5], { log: metrics.walked }), go(b, [ox - 1.5, 20, oz + 3.5], { log: metrics.walked })]);
  const P = 'block.plank', S = 'block.stone';
  const shape = [[0, 0, 0, P], [1, 0, 0, P], [2, 0, 0, P], [0, 0, 1, S], [2, 1, 0, S]];
  const aId = await H.actorOf(a);
  const start = await H.inventoryOf(a, aId);
  await hold(a, P);
  for (const [x, y, z] of shape.filter((c) => c[3] === P)) await placeBlock(a, [ox + x, 20 + y, oz + z]);
  await hold(a, S);
  for (const [x, y, z] of shape.filter((c) => c[3] === S)) await placeBlock(a, [ox + x, 20 + y, oz + z]);
  await chooseGift(a, 'freiform');
  const strip = node(a, '[data-glim-gift]');
  await strip.waitFor();
  await aimCell(a, [ox, 20, oz + 1]);
  await rightClick(a);
  await aimCell(a, [ox + 2, 21, oz]);
  await rightClick(a);
  await node(a, `${journal} [data-view="bp-new"]`).waitFor({ timeout: 15000 });
  await command(a, 'bp-name').fill('Schuppen');
  await confirmed(a, () => command(a, 'bp-save').click());
  const prints = (await records(a)).blueprint;
  const id = Object.keys(prints)[0];
  const print = prints[id];
  await command(a, `bp-pick-${id}`).click();
  await command(a, 'bp-turn').click();
  await command(a, 'bp-mirror-x').click();
  const want = blueprintCells(print, { turn: 1, mirror: 'x' });
  await command(a, 'bp-hold').click();
  await node(a, journal).waitFor({ state: 'hidden' });
  const origin = [ox + 4, 20, oz];
  await aimCell(a, [origin[0], 19, origin[2]], [origin[0] + 0.5, 19.95, origin[2] + 0.5]);
  assert.ok(await wait(a, (d, c) => d.target()?.adjacent?.join() === c.join(), origin), 'Ursprung im Blick');
  await confirmed(a, () => rightClick(a));
  const placed = want.cells.map(([x, y, z, blockId]) => ({ pos: [origin[0] + x, origin[1] + y, origin[2] + z], blockId }));
  const onBoth = await both(pair, (p) => wait(p, (d, cells) => cells.every(({ pos, blockId }) => d.block(...pos) === blockId), placed));
  const used = await both(pair, (p) => H.inventoryOf(p, aId));
  await chooseGift(a, 'freiform');
  await lookAt(a, [ox + 3, 20.5, oz + 1]);
  await settled(a);
  await shot(a, '14-freies-formen');
  check('Freies Formen · Bauwerk kopiert, „Schuppen“ gedreht und gespiegelt gesetzt, Zellen und Material auf beiden Geräten',
    onBoth.every(Boolean) && used.every((it) => it[P] === start[P] - 6 && it[S] === start[S] - 4) && print.name === 'Schuppen', `${id} bei ${origin}`);
  metrics.stations.formen = { site: [ox, 20, oz], id, origin, cells: placed.length };
}

// =====================================================================================================================
// 15 · Folgejahr: Blütenfest mit Anrede, Heddas Nebengeschichte, Festmusik, Glimmerumhang
async function festivalSpot(p, market) {
  const top = [market[0] + 0.5, market[1] - 1 + 0.95, market[2] + 0.5];
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) {
    const ok = await go(p, [market[0] + dx + 0.5, market[1], market[2] + dz + 0.5], { log: metrics.walked }).then(() => true, () => false);
    if (!ok) continue;
    await lookAt(p, top);
    if (await wait(p, (d) => d.use()?.panel === 'village' && !d.use().personId, null, 3000)) {
      await p.page.keyboard.press('KeyQ');
      await node(p, village).waitFor();
      return;
    }
  }
  throw new Error('Marktblock nicht frei im Blick');
}
async function stationFest() {
  const pair = pairOf();
  const [a, b] = pair;
  await H.dress(ctx.B, { pick: { top: 'umhang' } });
  const cloak = await both(pair, (p) => until(p, (d, id) => d.records().look?.[id]?.top === 'umhang', ctx.actor.B, 6000));
  await portrait(ctx.A, '15-glimmerumhang');
  check('Kleidung · nach dem Abspann trägt Tom den Glimmerumhang, beide Geräte sehen ihn', cloak.every(Boolean));
  const today = await dbg(a, (d) => d.time().day);
  assert.ok(today < 12, `Tag ${today} vor dem Blütenfest`);
  const market = await anchorCell(a, 'lindhain', 'market');
  await Promise.all(pair.map((p) => go(p, center(market), { near: 2.2, log: metrics.walked })));
  const before = await music('vor-dem-fest', 'lindhain');
  // Anrede beim Ansprechen: Am Fest steht dort die Festbeschreibung, deshalb am Tag davor (G8)
  await daytime(pair, helper);
  await talkTo(b, 'pim');
  const greeting = await node(b, `${village} [data-talk="pim"]`).innerText().catch(() => '');
  await closeVillage(b);
  helper('Uhr der Gastgeberin auf Tag 12, 12 Uhr vorgestellt (Blütenfest)');
  await clockTo(pair, ctx.host, 12, 12);
  for (const p of pair) assert.ok(await wait(p, (d) => d.time().day === 12 && d.people().filter((e) => e.activity === 'festival').length === 12, null, 40000), 'Festgäste');
  const fest = await music('fest', 'fest');
  // Anrede: Pim erzählt am Fest von „Lena und Tom“
  await talkTo(b, 'pim');
  await node(b, `${village} [data-key="village.talk:"]`).click();
  const speaker = await H.actorOf(b);                  // b ist das Gastgerät, je nach Rollenwechsel Lena oder Tom
  const said = await until(b, (d, id) => d.records().villageTalk?.[id]?.text?.includes('über den Wolken'), speaker, 6000);
  await b.page.waitForTimeout(400);
  if (!said) note(`Anrede: ${JSON.stringify(await dbg(b, (d) => ({ actor: d.actorId, other: d.otherId, talk: d.records().villageTalk,
    names: Object.fromEntries(Object.entries(d.records().look ?? {}).map(([k, v]) => [k, v.name])) })))}`);
  const talk = said ? await node(b, `${village} [data-talk="pim"]`).innerText().catch(() => '') : '(kein Festsatz)';
  await shot(b, '15-fest-pim');
  await closeVillage(b);
  const own = await dbg(b, (d, id) => d.records().look?.[id]?.name ?? '', speaker);
  const partner = own === NAMES.a ? NAMES.b : NAMES.a;
  check(`Anrede · Pims Gruß im Dorfgespräch nennt die Sprecherin (${own}) beim Namen`, !greeting.includes('{') && greeting.includes(own) && !greeting.includes(partner), greeting);
  check(`Anrede am Fest · Pim nennt beide beim Namen, die Sprecherin (${own}) zuerst`, talk.includes(`${own} und ${partner}`), talk);
  const giftBefore = await both([ctx.A, ctx.B], (p) => H.inventoryOf(b, ctx.actor[nameOf(p)]));
  await festivalSpot(a, market);
  await shot(a, '15-fest');
  await confirmed(a, () => node(a, `${village} [data-key="village.festival:"]`).click());
  await closeVillage(a);
  for (const p of pair) assert.ok(await wait(p, (d) => d.records().story?.folgejahr?.done?.includes('fest.spring')), 'fest.spring vermerkt');
  const giftAfter = await both([ctx.A, ctx.B], (p) => H.inventoryOf(b, ctx.actor[nameOf(p)]));
  const gain = (x, y) => Object.fromEntries(Object.keys(x).filter((k) => x[k] !== (y[k] ?? 0)).map((k) => [k, x[k] - (y[k] ?? 0)]));
  const gifts = giftAfter.map((x, i) => gain(x, giftBefore[i]));
  await talkTo(b, 'hedda');
  await confirmed(b, () => node(b, `${village} [data-key="village.side:"]`).click());
  await closeVillage(b);
  for (const p of pair) assert.ok(await wait(p, (d) => d.records().sideStory?.hedda?.step === 'holz'), 'Heddas Nebengeschichte Schritt 2');
  check('Folgejahr · Blütenfest gefeiert, beide gleich beschenkt, Heddas Nebengeschichte einen Schritt weiter, Musik wechselt vom Dorf zum Fest',
    before && fest && Object.keys(gifts[0]).length === 1 && JSON.stringify(gifts[0]) === JSON.stringify(gifts[1]), JSON.stringify({ gifts, music: [metrics.music['vor-dem-fest'], metrics.music.fest] }));
  metrics.stations.fest = { day: today, gifts, talk };
}

// =====================================================================================================================
// 16 · Wildnis: Schatzkiste, Inschrift, Tagebuch mit Inschriften und Karte
const { cacheLoot, loreAt } = await import(mod('glimmer/sim/wild.js'));
async function stationWildnis() {
  const pair = pairOf();
  const [a, b] = pair;
  const meta = await dbg(a, (d) => { const s = d.sim.readState(); return { seed: s.seed, generator: s.generator, bounds: s.bounds }; });
  const ruin = await a.page.evaluate(async (meta) => {
    const { wildSites } = await import('/assets/js/os/store/apps/glimmer/world/terrain.js');
    const r = wildSites(meta).home.ruin;
    return { x: r.x, z: r.z, cache: r.cache, inscription: r.inscription };
  }, meta);
  const aKey = await H.actorOf(a);
  const lootBefore = await H.inventoryOf(a, aKey);
  const atCache = await approach(a, ruin.cache, { log: metrics.walked });
  await useAt(a, ruin.cache, 'cache.open', atCache.point);
  const found = await statusText(a);
  await shot(a, '16-schatzkiste');
  const loot = cacheLoot(meta.seed, ruin.cache);
  const key = ruin.cache.join(',');
  const lootOk = await both(pair, async (p) => {
    const open = await wait(p, (d, [k, pos]) => d.records().cache?.[k] && d.block(...pos) === 'block.former_cache_open', [key, ruin.cache]);
    const items = await H.inventoryOf(p, aKey);
    return !!open && loot.every(([id, n]) => (items[id] ?? 0) === (lootBefore[id] ?? 0) + n);
  });
  check('Wildnis · Schatzkiste der Ruine geöffnet, Beute auf beiden Geräten', /^Gefunden: /.test(found) && lootOk.every(Boolean), found);
  const atStone = await approach(a, ruin.inscription, { log: metrics.walked });
  await useAt(a, ruin.inscription, 'lore.read', atStone.point);
  const reading = await statusText(a);
  const loreId = loreAt(meta.seed, ruin.inscription, 2);
  await shot(a, '16-inschrift');
  for (const p of pair) assert.ok(await wait(p, (d, id) => d.records().lore?.[id], loreId), 'Inschrift vermerkt');
  // Tagebuch der anderen: Reiter „Inschriften“ mit dem gelesenen Text
  await openJournal(b, 'lore');
  const loreText = await node(b, journal).innerText();
  await shot(b, '16-tagebuch-inschriften');
  await closeJournal(b);
  const snippet = reading.replace(/^.*„/, '').replace(/“.*$/, '').slice(0, 24);
  const readDay = await dbg(b, (d, id) => d.time().day, null);
  check('Wildnis · Inschrift gelesen, die andere findet sie im Tagebuch unter „Inschriften“ mit dem Spieltag der Welt (Tageslänge 20)',
    reading.includes('„') && loreText.includes(snippet) && loreText.includes(`von ${NAMES.a}, Tag ${readDay}`),
    `${reading.slice(0, 70)} · ${snippet} · Tag ${readDay}`);
  // Karte: besuchte Flächen auf beiden gleich, Markierung an der Ruine
  const seen = await both(pair, (p) => until(p, (d) => d.records().mapSeen?.main ?? null, null, 6000));
  await openJournal(a, 'map');
  const ready = await a.page.waitForFunction((w) => document.querySelector(`${w} .glim-journal-frame`) && !document.querySelector(`${w} [data-view="map-pending"]`), WIN, { timeout: 20000 }).then(() => true, () => false);
  const frame = a.page.locator(`${WIN} .glim-journal-frame`);
  const box = await frame.boundingBox();
  await a.page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await command(a, 'map-mark-name').fill('Ruine mit Kiste');
  await confirmed(a, () => command(a, 'map-mark').click());
  await shot(a, '16-karte');
  await closeJournal(a);
  const marks = await both(pair, (p) => until(p, (d) => { const m = Object.values(d.records().mapMark ?? {}); return m.length ? m.map((x) => x.name) : null; }, null, 5000));
  check('Karte · Geländebild im Tagebuch, besuchte Flächen auf beiden gleich, Markierung „Ruine mit Kiste“ auf beiden',
    ready && JSON.stringify(seen[0]) === JSON.stringify(seen[1]) && marks.every((m) => m?.includes('Ruine mit Kiste')), JSON.stringify(marks));
  metrics.stations.wildnis = { ruin, loot, loreId, found, reading };
}

// =====================================================================================================================
// 17 · Möbel: Werkbank von Hand, Stuhl (7B)
const freeCells = (p, n) => dbg(p, (d, n) => {
  const [x, y, z] = d.me().pos.map(Math.floor);
  const other = d.other()?.pos ?? null;
  const far = (c) => !other || Math.hypot(c[0] + 0.5 - other[0], c[2] + 0.5 - other[2]) > 2;
  const dry = (c) => { for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) for (const h of [-1, 0]) if (d.block(c[0] + i, y + h, c[2] + k) === 'block.water' || d.waterAt(c[0] + i, y + h, c[2] + k) > 0) return false; return true; };
  const ring = [];
  for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) if (Math.max(Math.abs(dx), Math.abs(dz)) >= 2) ring.push([dx, dz]);
  ring.sort((u, v) => Math.hypot(...u) - Math.hypot(...v));
  const out = [];
  for (const [dx, dz] of ring) {
    const c = [x + dx, y, z + dz];
    if (out.some((o) => Math.max(Math.abs(o[0] - c[0]), Math.abs(o[2] - c[2])) < 2)) continue;
    if (far(c) && dry(c) && d.block(...c) === 'block.air' && d.block(c[0], y + 1, c[2]) === 'block.air' && d.blocks.list[d.world.getIndex(c[0], y - 1, c[2])]?.solid) out.push(c);
    if (out.length === n) break;
  }
  return out;
}, n);
async function setBlock(pair, p, item, cell) {
  await hold(p, item);
  await face(p, [cell[0] + 0.5, cell[1] - 0.01, cell[2] + 0.5]);
  assert.ok(await until(p, (d, c) => d.target()?.adjacent?.join() === c.join(), cell, 8000), `Ziel für ${item}`);
  await confirmed(p, () => rightClick(p));
  return both(pair, (q) => until(q, (d, [c, id]) => d.block(...c) === id, [cell, item], 5000));
}
async function stationMoebel() {
  const pair = pairOf();
  const [a] = pair;
  const door = await anchorCell(a, 'weidenhang', 'door');
  await go(a, center([door[0] + 3, door[1], door[2] + 7]), { near: 3, log: metrics.walked }).catch((e) => note(`Weg zum Hof: ${e.message}`));
  await H.craftByHand(a, 'recipe.workbench');
  const cells = await freeCells(a, 2);
  assert.equal(cells.length, 2, 'zwei freie Zellen');
  const [bench, chair] = cells;
  await setBlock(pair, a, 'block.workbench', bench);
  await face(a, [bench[0] + 0.5, bench[1] + 0.5, bench[2] + 0.5]);
  assert.ok(await until(a, (d) => d.use()?.panel === 'craft', null, 5000), 'Werkbank im Blick');
  await a.page.keyboard.press('KeyQ');
  assert.ok(await until(a, (d) => d.panel()?.kind === 'craft'), 'Werkbank offen');
  const groups = await a.page.$$eval(`${WIN} [data-view="craft"][data-open="true"] [data-act="group"]`, (bs) => bs.map((x) => x.dataset.group));
  const furniture = a.page.locator(`${WIN} [data-view="craft"][data-open="true"] [data-act="group"][data-group="furniture"]`);
  if (await furniture.isVisible().catch(() => false)) await furniture.click();
  await H.craftAt(a, 'recipe.chair');
  await shot(a, '17-werkbank');
  await a.page.keyboard.press('Escape');
  await until(a, (d) => !d.panel());
  const set = await setBlock(pair, a, 'block.chair', chair);
  await face(a, [chair[0] + 0.5, chair[1] + 0.4, chair[2] + 0.5]);
  await frames(a, 6);
  await shot(a, '17-stuhl');
  check('Möbel · Werkbank von Hand gesetzt, Gruppe „Möbel“, Stuhl hergestellt und gesetzt, auf beiden Geräten', set.every(Boolean) && groups.includes('furniture'),
    groups.join(', '));
}

// =====================================================================================================================
// 18 · Glimmerwesen: Glimmerbeere säen, nachts ein wildes Glimmerwesen aufnehmen, es schläft im Bett mit
async function aimPet(p, ownerOrKey, kind, { wild = false } = {}) {
  for (let i = 0; i < 24; i++) {
    const pet = await dbg(p, (d, [who, wild]) => d.pets().find((x) => (wild ? x.key === who : x.owner === who)) ?? null, [ownerOrKey, wild]);
    if (pet && i % 6 === 5) {
      const me = await dbg(p, (d) => d.me().pos);
      const dx = me[0] - pet.pos[0], dz = me[2] - pet.pos[2], n = Math.hypot(dx, dz) || 1;
      await go(p, [pet.pos[0] + (dx / n) * 3, me[1], pet.pos[2] + (dz / n) * 3], { near: 1 }).catch(() => {});
      continue;
    }
    if (pet) {
      await face(p, [pet.pos[0], pet.pos[1] + 0.3, pet.pos[2]]);
      if (await until(p, (d, k) => d.use()?.kind === k, kind, 500)) return true;
    }
    await sleep(150);
  }
  return false;
}
async function stationWesen() {
  const pair = pairOf();
  const [a, b] = pair;
  const lena = ctx.A;
  await fillCan(lena);
  const site = await bedSite(lena, 1);
  assert.ok(site, 'Rasenzelle für die Glimmerbeere');
  await go(lena, site.stand, { log: metrics.walked });
  const [cell] = site.cells;
  await sow(pair, lena, { cells: [cell], seed: 'item.seed.glimmerberry', fertilize: true });
  helper('Uhr von Morgen zu Morgen vorgestellt, bis die Glimmerbeere reif ist');
  const ripeDay = await growUntilRipe(pair, lena, [cell]);
  await clockTo(pair, ctx.host, ripeDay, 21);
  const wildKey = `wild:${cell.join(',')}`;
  const wild = await both(pair, (p) => until(p, (d, k) => d.pets().find((x) => x.key === k) ?? null, wildKey, 8000));
  for (const p of pair) await face(p, [wild[0]?.pos[0] ?? cell[0], (wild[0]?.pos[1] ?? cell[1]) + 0.4, wild[0]?.pos[2] ?? cell[2]]);
  await frames(lena, 4);
  await shot(lena, '18-wildes-glimmerwesen');
  check('Glimmerwesen · nachts wartet ein wildes Glimmerwesen über der reifen Glimmerbeere, auf beiden Geräten', wild.every(Boolean) && wild[0].id === wild[1].id,
    JSON.stringify(wild.map((w) => w?.id)));
  await hold(lena, 'item.crop.glimmerberry');
  assert.ok(await aimPet(lena, wildKey, 'pet.adopt', { wild: true }), 'Blick auf das wilde Glimmerwesen');
  await confirmed(lena, () => lena.page.keyboard.press('KeyQ'));
  const mine = await both(pair, (p) => until(p, (d, id) => d.records().pet?.[id] ?? null, ctx.actor.A, 5000));
  check('Glimmerwesen · Lena nimmt es mit der Glimmerbeere auf, es gehört ihr auf beiden Geräten', mine.every(Boolean) && mine[0].kind === mine[1].kind, JSON.stringify(mine[0]));
  // Ins Bett: das Glimmerwesen schläft mit
  const bed = await dbg(lena, (d) => {
    const [x, y, z] = d.me().pos.map(Math.floor);
    let best = null;
    for (let i = -40; i <= 40; i++) for (let k = -40; k <= 40; k++) for (let h = -4; h <= 4; h++) {
      if (d.block(x + i, y + h, z + k) !== 'block.bed') continue;
      const dist = Math.hypot(i, k);
      if (!best || dist < best.dist) best = { c: [x + i, y + h, z + k], dist };
    }
    return best?.c ?? null;
  });
  assert.ok(bed, 'Bett im Haus');
  const atBed = await approach(lena, bed, { log: metrics.walked });
  await useAt(lena, bed, 'rest.start', atBed.point);
  const asleep = await both(pair, (p) => until(p, (d, id) => d.pets().find((x) => x.owner === id)?.sleep ?? null, ctx.actor.A, 8000));
  await frames(lena, 6);
  await shot(lena, '18-glimmerwesen-schlaeft');
  check('Glimmerwesen · Lena legt sich ins Bett, ihr Glimmerwesen schläft mit, auf beiden Geräten', asleep.every(Boolean), JSON.stringify(asleep));
  await lena.page.keyboard.down('KeyW'); await sleep(300); await lena.page.keyboard.up('KeyW');
  await until(lena, (d) => !d.records().rest?.[d.actorId], null, 8000);
  metrics.stations.wesen = { cell, ripeDay, pet: mine[0], bed };
}

// =====================================================================================================================
// 19 · Nacht: bei „Friedlich“ keine Gefahr, ohne „Friedlich“ ein Schatten auf beiden Geräten (7K)
// Dunkle Wiese außerhalb der Hofgrenze (dort entsteht nichts, creatureConfig.safe): Ortsbox des Hofs aus Anker und Ortsdaten,
// dazu ein dunkler Ring im Entstehungsabstand (8 bis 13 Blöcke) um den Standort.
const darkSpot = (p) => p.page.evaluate(async (w) => {
  const d = document.querySelector(`${w} .glim`)._glimmer.session.play.debug;
  const farm = (await import(new URL('assets/js/os/store/apps/glimmer/content/places/weidenhang.js', document.baseURI).href)).default;
  const door = d.world.anchors().find((a) => a.placeId === 'weidenhang' && a.id === 'door').pos;
  const local = farm.anchors.find((a) => a.id === 'door').pos;
  const min = door.map((v, i) => v - local[i]);
  const max = min.map((v, i) => v + farm.size[i]);
  const inFarm = (x, z) => x >= min[0] - 1 && x <= max[0] + 1 && z >= min[2] - 1 && z <= max[2] + 1;
  const solid = (x, y, z) => !!d.blocks.list[d.world.getIndex(x, y, z)]?.solid;
  const ground = (x, z, y0) => { for (let y = y0 + 6; y >= y0 - 6; y--) if (solid(x, y - 1, z) && !solid(x, y, z) && !solid(x, y + 1, z) && d.block(x, y, z) !== 'block.water') return y; return null; };
  const dark = (x, y, z) => d.world.lightAt(x, y, z).local < 3;
  const c = [Math.floor((min[0] + max[0]) / 2), door[1], Math.floor((min[2] + max[2]) / 2)];
  const half = Math.max(farm.size[0], farm.size[2]) / 2;
  for (let r = half + 16; r <= half + 40; r += 3) for (let a = 0; a < 32; a++) {
    const x = Math.floor(c[0] + Math.cos((a / 32) * Math.PI * 2) * r), z = Math.floor(c[2] + Math.sin((a / 32) * Math.PI * 2) * r);
    const y = ground(x, z, c[1]);
    if (y === null || inFarm(x, z) || !dark(x, y, z)) continue;
    let ok = 0, all = 0;
    for (let k = 0; k < 16; k++) for (const rr of [9, 12]) {
      const qx = Math.floor(x + Math.cos((k / 16) * Math.PI * 2) * rr), qz = Math.floor(z + Math.sin((k / 16) * Math.PI * 2) * rr);
      all++;
      const qy = ground(qx, qz, y);
      if (qy !== null && !inFarm(qx, qz) && dark(qx, qy, qz)) ok++;
    }
    if (ok >= all * 0.75) return [x + 0.5, y, z + 0.5];
  }
  return null;
}, WIN);
async function stationNacht() {
  const pair = pairOf();
  const [a, b] = pair;
  const spot = await darkSpot(a);
  assert.ok(spot, 'dunkle Wiese ohne Laternen');
  await go(a, spot, { near: 1, log: metrics.walked });
  await go(b, spot, { near: 2.5, log: metrics.walked });
  const time = await dbg(a, (d) => d.time());
  if (time.hour < 21 && time.hour >= 6) await clockTo(pair, ctx.host, time.day, 21);
  await ensurePeaceful(pair, ctx.host, true);
  await sleep(20000);
  const calm = await both(pair, (p) => dbg(p, (d) => Object.keys(d.records().creature ?? {}).length));
  check('Nacht bei „Friedlich“ · 20 Sekunden auf der dunklen Wiese, kein Wesen auf beiden Geräten', calm.every((n) => n === 0), JSON.stringify(calm));
  await ensurePeaceful(pair, ctx.guest, false);
  const seen = await both(pair, (p) => until(p, (d) => { const c = d.records().creature ?? {}; return Object.keys(c).find((id) => c[id]?.kind === 'schatten') ?? null; }, null, 60000));
  const look = seen[0] && await dbg(a, (d, id) => d.scene().props.find((x) => x.id === id)?.pos ?? null, seen[0]);
  if (look) for (const p of pair) await face(p, [look[0], look[1] + 1.2, look[2]]);
  await frames(a, 4);
  await shot(a, '19-nacht-schatten');
  await shot(b, '19-nacht-schatten-gast');
  check('Nacht ohne „Friedlich“ · ein Schatten erscheint auf beiden Geräten', !!seen[0] && seen[0] === seen[1], JSON.stringify(seen));
  await ensurePeaceful(pair, ctx.host, true);
  const gone = await both(pair, (p) => until(p, (d) => Object.keys(d.records().creature ?? {}).length === 0 && !d.fight().fallen, null, 10000));
  check('„Friedlich“ lässt den Schatten vergehen', gone.every(Boolean));
}

// =====================================================================================================================
// 20 · Musterwelt der Vollversion, Server aus, Offline-Start
async function stationOffline() {
  const [host, guest] = pairOf();
  const last = await saveNow();
  await H.leave(guest);
  await H.leave(host);
  const kept = await both([host, guest], (p) => H.shelved(p, ctx.worldId));
  const [download] = await Promise.all([host.page.waitForEvent('download', { timeout: 30000 }),
    node(host, `.glim-world[data-world="${ctx.worldId}"] [data-act="export-world"]`).click()]);
  const exported = path.join(run.dir, `${SAMPLE}.glimmertal.world`);
  await download.saveAs(exported);
  const text = fs.readFileSync(exported, 'utf8');
  const state = decodeWorld(text, codec);
  const hash = await hashState(state);
  check('Musterwelt 1.0 · Export über „Datei“ im Startmenü trägt den Kopf der Gastgeberin nach dem gemeinsamen Sichern',
    kept[0]?.rev === state.rev && kept[0]?.hash === hash && state.rev >= last.rev && state.worldId === ctx.worldId,
    `gesichert ${last.rev}, Bibliothek ${kept[0]?.rev}/${kept[1]?.rev}, Datei ${state.rev}`);
  H.writeJson(path.join(run.dir, `${SAMPLE}.expect.json`), {
    file: `${SAMPLE}.glimmertal.world`,
    made: `browser/7q.mjs, Lauf ${run.id}: neue Welt (Generator 3, Tageslänge 20) von der Bruchlandung bis ins Folgejahr mit Lena und Tom, über „Datei“ exportiert`,
    version: VERSIONS.app, worldId: state.worldId, rev: state.rev, hash, content: state.records.world.info.content, generator: state.generator,
    dayLength: state.records.world?.info?.dayLength ?? null, story: state.records.story, storySettings: state.records.storySettings,
    ability: state.records.ability, names: Object.fromEntries(Object.entries(state.records.look ?? {}).map(([id, l]) => [id, l.name ?? null])),
    blueprint: state.records.blueprint, sideStory: state.records.sideStory, villageFestival: state.records.villageFestival, pet: state.records.pet,
    lore: Object.keys(state.records.lore ?? {}), cache: Object.keys(state.records.cache ?? {}), mapMark: state.records.mapMark, blockEdits: state.blockEdits.length,
  });
  metrics.stations.musterwelt = { rev: state.rev, hash, kept };
  // Server beenden, beide Profile neu starten
  for (const p of [ctx.A, ctx.B]) await closeApp(p.page).catch(() => {});
  await closeProfiles();
  await H.stopServer();
  check('Offline · Server beendet', !(await H.answers()));
  ctx.A = await setup('a', { fresh: false });
  ctx.B = await setup('b', { fresh: false });
  for (const p of [ctx.A, ctx.B]) check(`Offline · ${nameOf(p)} startet Glimmertal aus dem installierten Store-Eintrag`, !(await storeInstall(p.page)));
  const [h2, g2] = nameOf(host) === 'A' ? [ctx.A, ctx.B] : [ctx.B, ctx.A];
  ctx.host = h2; ctx.guest = g2;
  await H.openSaved(h2, ctx.worldId);
  await pairUp(h2, g2);
  const head = await synced(h2, g2);
  const render = await both([h2, g2], (p) => loaded(p));
  const done = await both([h2, g2], async (p) => {
    await openJournal(p, 'history');
    const text = await node(p, journal).innerText();
    await closeJournal(p);
    return text;
  });
  const chapters = ['Bruchlandung', 'Das flüsternde Holz', 'Was der See vergisst', 'Herz aus Stein', 'Nebel über dem Moor'];
  const r = await records(h2);
  await openJournal(g2, 'history');
  await shot(g2, '20-offline-verlauf');
  await closeJournal(g2);
  await settled(h2);
  await shot(h2, '20-offline');
  check('Offline · beide öffnen die Welt zu zweit ohne Server, Mesh-Worker läuft, der Verlauf zeigt jedes Kapitel und das Finale als abgeschlossen',
    head.worldId === ctx.worldId && head.rev >= state.rev && render.every((x) => x?.mode === 'worker') && r.story.finale.step === 'frei'
    && done.every((t) => chapters.every((c) => t.includes(c)) && (t.match(/abgeschlossen/g) ?? []).length >= 6),
    JSON.stringify({ rev: head.rev, finale: r.story.finale.step, counted: done.map((t) => (t.match(/abgeschlossen/g) ?? []).length) }));
  metrics.stations.offline = { head, render: render.map((x) => x?.mode) };
}

// =====================================================================================================================
// Ablauf
const { connect, liveHead } = await import('./1i-licht-mess.mjs');
const RUNNERS = {
  store: stationStore, muster: stationMuster, welt: stationWelt, prolog: stationProlog, beet: stationBeet, altwald: stationAltwald,
  wechsel1: () => roleSwitch('wechsel1'),
  spiegelsee: () => region('spiegelsee', { firstAgree: guestCloses }),
  kammgebirge: () => region('kammgebirge'),
  moor: () => region('daemmermoor', { beforeRiddle: hostCloses }),
  material: stationMaterial, finale: stationFinale, wechsel2: () => roleSwitch('wechsel2'), formen: stationFormen, fest: stationFest,
  wildnis: stationWildnis, moebel: stationMoebel, wesen: stationWesen, nacht: stationNacht, offline: stationOffline,
};
let failed = null;
try {
  await H.serve();
  ctx.A = await setup('a');
  ctx.B = await setup('b');
  if (FROM !== 'store') await stationStore();
  if (STATIONS.indexOf(FROM) > STATIONS.indexOf('welt')) {
    // Entwicklung: eine gesicherte Zwischenwelt bei A laden, B tritt bei
    const file = process.env.GLIMMER_7Q_STAND;
    assert.ok(file, 'GLIMMER_7Q_STAND fehlt');
    const text = fs.readFileSync(file, 'utf8');
    const state = decodeWorld(text, codec);
    await H.importWorld(ctx.A, path.basename(file), text);
    await H.openSaved(ctx.A, state.worldId);
    await pairUp(ctx.A, ctx.B);
    ctx.host = ctx.A; ctx.guest = ctx.B; ctx.worldId = state.worldId;
    ctx.actor.A = await H.actorOf(ctx.A); ctx.actor.B = await H.actorOf(ctx.B);
    ctx.day = await dbg(ctx.A, (d) => d.time().day);
    note(`Entwicklung: Beginn bei ${FROM} mit ${path.basename(file)} (Revision ${state.rev})`);
  }
  for (const name of STATIONS) {
    if (!wanted(name) || (name === 'store' && FROM !== 'store')) continue;
    const runner = RUNNERS[name];
    if (!runner) { note(`Station ${name} fehlt noch`); break; }
    const s0 = Date.now();
    note(`— Station ${name}`);
    await runner();
    metrics.seconds[name] = Math.round((Date.now() - s0) / 1000);
    // Jede Figur bleibt an ihr Gerät gebunden, über Unterbrechungen, Rollenwechsel und den Offline-Start hinweg
    if (ctx.actor.A && ctx.actor.B && name !== 'muster') {
      const now = await both([ctx.A, ctx.B], (p) => H.actorOf(p).catch(() => null));
      if (now[0] !== ctx.actor.A || now[1] !== ctx.actor.B) {
        metrics.bindingChanges.push({ after: name, was: [ctx.actor.A, ctx.actor.B], now });
        note(`Figuren nach ${name}: A ${now[0]}, B ${now[1]} (vorher ${ctx.actor.A}, ${ctx.actor.B})`);
      }
    }
    await keepStand(name);
  }
  check('Figuren · jede Figur bleibt über alle Stationen an ihr Gerät gebunden', metrics.bindingChanges.length === 0, JSON.stringify(metrics.bindingChanges));
} catch (error) {
  failed = error;
  metrics.error = portable(error.stack ?? error.message);
  if (!error.counted) checks.check(portable(error.message), false);
  for (const [i, p] of profiles.entries()) await p.shot(path.join(run.dir, `fehler-${i}.png`)).catch(() => {});
  metrics.abbruch = [];
  for (const p of profiles) {
    metrics.abbruch.push(await ses(p, (s) => ({ state: s.state, role: s.net?.role, saved: s.net?.saved, me: s.play?.debug.me(), story: s.play?.debug.records().story,
      use: s.play?.debug.use(), last: s.play?.debug.lastResult(), time: s.play?.debug.time() })).catch(() => null));
  }
} finally {
  metrics.seconds.gesamt = Math.round((Date.now() - t0) / 1000);
  const logs = [...closedLogs, ...profiles.flatMap((p) => p.logs)].map(portable);
  const failures = checks.done(logs);
  const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
  metrics.shots = shots;
  fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), [
    `Aufruf: env -u HEADED GLIMMER_7Q_PORT=${PORT} GLIMMER_PLAYWRIGHT=… python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/7q.mjs`
      + (FROM !== 'store' || UNTIL !== 'offline' ? ` (Stationen ${FROM} bis ${UNTIL})` : ''),
    `Arbeitskopie ${WHERE} · HEAD ${commit} · Glimmertal ${VERSIONS.app}`,
    `Node ${process.version} · ${metrics.platform} · Chromium ${metrics.chromium ?? '?'} ohne Fenster, stumm, zwei frische Store-Profile · Dauer ${metrics.seconds.gesamt} s`,
    ...checks.lines.map(portable),
    '',
  ].join('\n'));
  fs.writeFileSync(path.join(run.dir, 'messwerte.json'), JSON.stringify(metrics, null, 2).replaceAll(os.homedir(), '~') + '\n');
  await closeProfiles();
  await H.stopServer();
  console.log(`7Q · ${run.id} · ${path.relative(ROOT, run.dir)} · ${metrics.seconds.gesamt} s`);
  process.exitCode = failures ? 1 : 0;
}
