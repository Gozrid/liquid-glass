// 1K-F · Saatgut- und Beetregel — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/1k-f.test.mjs
// Vertrag: technik.md 10.2, 10.3, 10.8 „F“. Prüfdaten: hofprobe-v1.json (hofprobe, hofprobeCheckpoint).
// Ab Phase 2 (11.3, Paket 2F): farm.till und farm.sow brauchen keine Freischaltung mehr, farm.till kostet Kraft (Datensatz
// energy in derselben Revision), weitere Regeln und Pflanzen kommen dazu. Diese Prüfung hält davon fest, was die Hofprobe
// berührt. Alles Weitere prüft unit/2f.test.mjs.
//
// Echte Module: content/blocks.js, content/items.js, content/thread.js, content/farm.js, world/chunks.js,
// world/collision.js (moveBody, BODY, raycast), sim/* samt sim/farm.js, state.js. Regeln { ...baseRules, ...farmRules }.
// Ersatz bis zur Integration (10.8): thread.hold und thread.release schreiben bzw. entfernen den Datensatz threadRecord
// aus den Prüfdaten. Die Ersatzregel prüft wie 10.3 invalid, locked, out_of_reach und no_sight (echter Blickstrahl).
// Solange inventory.bar aus baseRules noch keine Gegenstände aus ITEMS annimmt (Teil von S, 10.3 „S außerdem“), ersetzt
// eine Zeile mit knownItem sie. Kapitel und withChapter (G) sind nicht Teil dieser Prüfung: Schritt und records.story
// der Prüfdaten prüft 1k-g, hier nur, dass die Revisionen ohne story dieselben bleiben.
//
// Jede Folge läuft auf drei Wegen: Gastgeberin (submitAction), Gastgerät (applyDelta der Simulation) und reines
// Nachspielen (applyDelta aus state.js). Nach jedem Eintrag müssen alle drei denselben Stand haben.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APPS, mod } from '../lib.mjs';
import { hofprobe, hofprobeCheckpoint } from '../fixtures/index.mjs';

const A = await import(mod('glimmer/sim/actions.js'));
const F = await import(mod('glimmer/sim/farm.js'));
const CF = await import(mod('glimmer/content/farm.js'));
const { ITEMS, itemDef, knownItem } = await import(mod('glimmer/content/items.js'));
const { THREAD_RANGE, SIGHT_SLACK, THREAD_SLACK } = await import(mod('glimmer/content/thread.js'));
const { inventoryOf, inventoryRecord, isBar } = await import(mod('glimmer/sim/inventory.js'));
const { eyeOf } = await import(mod('glimmer/sim/movement.js'));
const { createBlocks } = await import(mod('glimmer/content/blocks.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { moveBody, BODY, raycast } = await import(mod('glimmer/world/collision.js'));
const { applyDelta } = await import(mod('glimmer/state.js'));
const { createSimulation, baseRules, hasFields } = A;
const { farmRules } = F;

const blocks = createBlocks();
const physics = { moveBody, BODY, raycast };
const wire = (v) => JSON.parse(JSON.stringify(v));
const SEED = 'item.seed.carrot', PLANK = 'block.plank';
const BUNDLE = [12, 1, 1];
const BEET = [[1, 0, 1], [2, 0, 1], [3, 0, 1], [1, 0, 2], [2, 0, 2], [3, 0, 2]];
const key = (pos) => pos.join(',');
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// ---------------------------------------------------------------------------
// Ersatz für die Nachbarn bis zur Integration
// ---------------------------------------------------------------------------
/** thread.hold/thread.release als Ersatz: Prüfreihenfolge wie 10.3, geschrieben wird threadRecord aus den Prüfdaten. */
function threadStub(fix) {
  return {
    'thread.hold'(ctx, { actorId, payload }) {
      const t = payload?.target;
      if (!hasFields(payload, ['target']) || !Array.isArray(t) || t.length !== 3 || !t.every(Number.isFinite)) return { reject: 'invalid' };
      if (!ctx.state.records?.ability?.thread) return { reject: 'locked' };
      const eye = eyeOf(ctx.actor.pos, ctx.physics.BODY);
      const d = dist(eye, t);
      if (d > THREAD_RANGE) return { reject: 'out_of_reach' };
      if (d > SIGHT_SLACK && ctx.physics.raycast(ctx.world, eye, t.map((v, i) => v - eye[i]), d - SIGHT_SLACK)) return { reject: 'no_sight' };
      const rec = fix.threadRecord[actorId];
      // Der Ersatz schreibt nur den vorbereiteten Datensatz; er muss zur Aktion und zum Fußpunkt passen.
      if (!rec || dist(rec.target, t) > 0 || dist(rec.pos, ctx.actor.pos) > THREAD_SLACK) throw new Error(`Ersatz thread.hold: kein passender threadRecord für ${actorId}`);
      return { records: [{ collection: 'thread', id: actorId, value: wire(rec) }], flush: true };
    },
    'thread.release'(ctx, { actorId, payload }) {
      if (!hasFields(payload, [])) return { reject: 'invalid' };
      return ctx.state.records?.thread?.[actorId] ? { records: [{ collection: 'thread', id: actorId, value: null }] } : {};
    },
  };
}

/** Nimmt inventory.bar aus baseRules schon Gegenstände aus ITEMS an? Sonst Ersatz nach 10.3 „S außerdem“. */
const BAR_TAKES_ITEMS = !baseRules['inventory.bar']({ blocks, state: { records: {} } },
  { actorId: 'a', payload: { bar: [SEED, null, null, null, null, null, null, null, null] } })?.reject;
const barStub = BAR_TAKES_ITEMS ? {} : {
  'inventory.bar'(ctx, { actorId, payload }) {
    const bar = payload?.bar;
    if (!hasFields(payload, ['bar']) || !isBar(bar) || !bar.every((id) => id === null || knownItem(ctx.blocks, id))) return { reject: 'invalid' };
    return { records: [inventoryRecord(actorId, { ...inventoryOf(ctx.state, actorId), bar })] };
  },
};

const rulesFor = (fix) => ({ ...baseRules, ...barStub, ...threadStub(fix), ...farmRules });

// ---------------------------------------------------------------------------
// Geräte und Lauf
// ---------------------------------------------------------------------------
function newWorldFor(cp) {
  return createWorld({ meta: { seed: cp.seed, generator: cp.generator, bounds: cp.bounds }, places: cp.places, blocks, edits: cp.blockEdits });
}

/** Gastgeberin, Gastgerät und reines Nachspielen über denselben Deltas. */
function trio(cp, fix) {
  const rules = rulesFor(fix);
  const config = { reach: fix.config.reach };
  const make = (world, state, withRules) => createSimulation({ world, state: wire(state), rules: withRules ? rules : baseRules, config, physics, blocks });
  const hostWorld = newWorldFor(cp), guestWorld = newWorldFor(cp);
  const t = {
    host: make(hostWorld, cp, true), guest: make(guestWorld, cp, false), folded: wire(cp), hostWorld, deltas: [],
    /** Figuren versetzen: Simulationen aus readState() mit denselben Welten neu anlegen, keine Revision. */
    place(posById) {
      const move = (s) => { for (const [id, pos] of Object.entries(posById)) s.actors[id].pos = [...pos]; return s; };
      t.host = make(hostWorld, move(t.host.readState()), true);
      t.guest = make(guestWorld, move(t.guest.readState()), false);
      t.folded = move(t.folded);
    },
    act(action) {
      const out = t.host.submitAction(wire(action));
      if (out.delta) {
        const got = t.guest.applyDelta(wire(out.delta));
        assert.equal(got.applied, true, `Gastgerät übernimmt Revision ${out.delta.rev}`);
        assert.deepEqual(got.chunks, out.chunks, 'dieselben Teilstücke');
        t.folded = applyDelta(t.folded, wire(out.delta));
        t.deltas.push(wire(out.delta));
      }
      return out;
    },
    same(label) {
      const h = t.host.readState();
      assert.deepEqual(t.guest.readState(), h, `Gastgerät ${label}`);
      assert.deepEqual(t.folded, h, `applyDelta ${label}`);
      return h;
    },
  };
  return t;
}

/** Blöcke des Beets und field-Datensätze passen zueinander: Ackerboden ohne, Beet mit crop, Gras ohne Datensatz. */
function checkFieldsMatchBlocks(state, world, label) {
  const field = state.records.field ?? {};
  for (const pos of BEET) {
    const id = world.getBlock(...pos), rec = field[key(pos)];
    if (id === 'block.grass') assert.equal(rec, undefined, `${label}: Gras ${key(pos)} ohne Feld`);
    else if (id === 'block.soil') assert.ok(rec && !rec.crop, `${label}: Ackerboden ${key(pos)} mit Feld ohne crop`);
    else if (id === 'block.soil_sown') assert.ok(rec?.crop, `${label}: Beet ${key(pos)} mit crop`);
    else assert.fail(`${label}: unerwarteter Block ${id} auf ${key(pos)}`);
  }
  assert.deepEqual(Object.keys(field).sort(), BEET.map(key).filter((k) => field[k]).sort(), `${label}: kein Feld außerhalb des Beets`);
}

/** Form der Revision je angenommener Hofaktion: genau ein Block und die Datensätze der Gruppe aus 10.3. */
function checkGroup(action, delta, state) {
  const { actorId, kind, payload } = action;
  const coll = delta.records.map((r) => `${r.collection}/${r.id}`);
  if (kind === 'seed.take') {
    assert.deepEqual(delta.blocks, [{ pos: payload.pos, blockId: 'block.air' }]);
    const holder = Object.keys(state.records.thread ?? {}).find((id) => id !== actorId);
    const ids = [actorId, holder].sort();
    assert.deepEqual(coll, [...ids.map((id) => `inventory/${id}`), `lastActions/${actorId}`], 'beide Inventare nach ID, dann lastActions');
  } else if (kind === 'farm.till') {
    assert.deepEqual(delta.blocks, [{ pos: payload.pos, blockId: 'block.soil' }]);
    assert.deepEqual(coll, [`field/${key(payload.pos)}`, `energy/${actorId}`, `lastActions/${actorId}`], 'ab Phase 2 kostet Hacken Kraft (11.3)');
  } else if (kind === 'farm.sow') {
    assert.deepEqual(delta.blocks, [{ pos: payload.pos, blockId: 'block.soil_sown' }], 'Block in derselben Revision');
    assert.deepEqual(coll, [`field/${key(payload.pos)}`, `inventory/${actorId}`, `lastActions/${actorId}`], 'Feld und Inventar in derselben Revision');
    assert.equal(delta.records[0].value.crop.by, actorId);
  }
}

/** Einen Eintrag der Prüfdaten ausführen und gegen expect prüfen. → Ergebnis samt Delta oder null */
function runEntry(t, entry, i, log) {
  const label = `#${i} ${entry.name}`;
  if (entry.pos) {
    t.place(entry.pos);
    log?.push(`${String(i).padStart(2)} · ${entry.name} → versetzt`);
    t.same(label);
    return null;
  }
  const { action, expect } = entry;
  const out = t.act(action);
  assert.deepEqual({ accepted: out.result.accepted, reason: out.result.reason, rev: out.result.rev },
    { accepted: expect.accepted, reason: expect.reason, rev: expect.rev }, label);
  assert.ok(out.delta, `${label}: erstmals verbucht, also ein Delta`);
  const state = t.same(label);
  if (expect.accepted) checkGroup(action, out.delta, state);
  else assert.deepEqual(out.delta.blocks, [], `${label}: Ablehnung ändert keinen Block`);
  for (const [cell, id] of Object.entries(expect.blocks ?? {})) assert.equal(t.hostWorld.getBlock(...cell.split(',').map(Number)), id, `${label}: Block ${cell}`);
  for (const [id, items] of Object.entries(expect.items ?? {})) assert.deepEqual(inventoryOf(state, id).items, items, `${label}: Bestand ${id}`);
  for (const [collection, byId] of Object.entries(expect.records ?? {})) {
    if (collection === 'story') continue;                    // Schritte prüft 1k-g (withChapter)
    for (const [id, value] of Object.entries(byId)) assert.deepEqual(state.records[collection]?.[id], value, `${label}: ${collection}/${id}`);
  }
  checkFieldsMatchBlocks(state, t.hostWorld, label);
  log?.push(`${String(i).padStart(2)} · ${entry.name} → ${out.result.accepted ? 'angenommen' : out.result.reason}, rev ${out.result.rev}`);
  return out;
}

const runAll = (fix, cp, entries, log) => {
  const t = trio(cp, fix);
  entries.forEach((entry, i) => runEntry(t, entry, i, log));
  return t;
};
const indexOf = (fix, name) => fix.steps.findIndex((s) => s.name.startsWith(name));

// ---------------------------------------------------------------------------
// Prüfungen
// ---------------------------------------------------------------------------
test('content/farm.js: Möhre, Saat und Quelle, eingefroren, Kennungen passen zu Blöcken und Gegenständen', () => {
  // Phase 2 hängt Pflanzen an und erweitert die Einträge (11.3): die Möhre bleibt die erste mit derselben Kennung und Saat
  const { id, name, seed } = CF.CROPS[0];
  assert.deepEqual({ id, name, seed }, { id: 'crop.carrot', name: 'Möhre', seed: SEED });
  assert.deepEqual(wire(CF.SEED_SOURCES), { 'block.seeds': { itemId: SEED, each: 3 } });
  assert.ok(Object.isFrozen(CF.CROPS) && CF.CROPS.every(Object.isFrozen));
  assert.ok(Object.isFrozen(CF.SEED_SOURCES) && Object.values(CF.SEED_SOURCES).every(Object.isFrozen));
  assert.equal(CF.cropOfSeed(SEED), CF.CROPS[0]);
  for (const bad of [PLANK, 'crop.carrot', 'item.unbekannt', '', null, undefined, 3, {}]) assert.equal(CF.cropOfSeed(bad), null, String(bad));
  for (const crop of CF.CROPS) assert.ok(itemDef(crop.seed), `Saat ${crop.seed} steht in ITEMS`);
  for (const [blockId, src] of Object.entries(CF.SEED_SOURCES)) {
    assert.ok(Object.hasOwn(blocks.index, blockId), `Quelle ${blockId} ist ein Block`);
    assert.equal(blocks.list[blocks.index[blockId]].breakable, false, 'Quelle nicht abbaubar: wirkt nur über seed.take');
    assert.ok(CF.cropOfSeed(src.itemId), 'Quelle liefert eine Saat');
    assert.ok(Number.isSafeInteger(src.each) && src.each > 0);
  }
  assert.ok(ITEMS.some((i) => i.id === SEED));
});

test('sim/farm.js: Regelarten, rein, nur Importe aus sim/ und content/', () => {
  assert.deepEqual(Object.keys(farmRules).sort(), ['animal.collect', 'animal.feed', 'animal.pet', 'animal.place', 'can.fill',
    'farm.clear', 'farm.harvest', 'farm.sow', 'farm.till', 'farm.water', 'hive.collect', 'seed.take']);   // ab Phase 2 (11.3)
  assert.ok(Object.isFrozen(farmRules));
  for (const k of Object.keys(farmRules)) assert.equal(Object.hasOwn(baseRules, k), false, `${k} kollidiert nicht mit baseRules`);
  const dir = path.join(APPS, 'glimmer');
  const sim = fs.readFileSync(path.join(dir, 'sim/farm.js'), 'utf8');
  for (const [, spec] of sim.matchAll(/^\s*import\s[^'"]*['"]([^'"]+)['"]/gm)) assert.match(spec, /^(\.\/[\w-]+|\.\.\/content\/[\w-]+)\.js$/, `sim/farm.js importiert ${spec}`);
  const content = fs.readFileSync(path.join(dir, 'content/farm.js'), 'utf8');
  assert.doesNotMatch(content, /^\s*import\s/m, 'content/farm.js ohne Importe');
  for (const [f, src] of [['sim/farm.js', sim], ['content/farm.js', content]]) {
    assert.doesNotMatch(src, /\b(document|window|indexedDB|localStorage|fetch|Math\.random|Date\.now|performance)\b/, `${f} ohne Browserdienste, Zufall, Uhrzeit`);
    assert.doesNotMatch(src, /['"](actors|clock|lastActions)['"]/, `${f} schreibt nie actors, clock, lastActions`);
  }
});

test('Hofprobe: die ganze Folge mit echter Welt, Blöcke, Bestände und field nach jedem Eintrag', (tc) => {
  const fix = hofprobe();
  const log = [];
  const t = runAll(fix, hofprobeCheckpoint(fix), fix.steps, log);
  const end = t.same('Ende');
  assert.equal(end.rev, 30);
  // Endstand: sechs besäte Felder, je drei von a (z 1) und b (z 2), Saat verbraucht, Bündel Luft
  assert.deepEqual(end.records.field, Object.fromEntries(BEET.map((pos) => [key(pos),
    { pos, tilled: 0, crop: { id: 'crop.carrot', sown: 0, by: pos[2] === 1 ? 'a' : 'b' } }])));
  for (const pos of BEET) assert.equal(t.hostWorld.getBlock(...pos), 'block.soil_sown');
  assert.equal(t.hostWorld.getBlock(...BUNDLE), 'block.air');
  assert.deepEqual(inventoryOf(end, 'a'), { items: { [PLANK]: 4 } });
  assert.deepEqual(inventoryOf(end, 'b'), { items: { [PLANK]: 4 }, bar: [SEED, PLANK, null, null, null, null, null, null, null] });
  // Bilanz: 2 × 3 Samen ausgegeben, sechs Felder besät, kein Bündel im Inventar
  const given = t.deltas.flatMap((d) => d.records).filter((r) => r.collection === 'inventory');
  assert.ok(given.every((r) => !('block.seeds' in r.value.items) && !('block.soil' in r.value.items)), 'Bündel und Boden nie im Inventar');
  assert.equal(t.deltas.filter((d) => d.blocks.some((b) => b.blockId === 'block.soil_sown')).length, 6);
  const takes = t.deltas.filter((d) => d.blocks.some((b) => key(b.pos) === key(BUNDLE)));
  assert.equal(takes.length, 1, 'das Bündel wirkt genau einmal');
  // Ohne withChapter fehlt nur records.story; Revisionen und Ergebnisse sind dieselben wie in der Folge
  assert.equal(end.records.story.fadenprobe.step, 'faden', 'story bleibt ohne Kapitel unverändert (Schritte prüft 1k-g)');
  for (const line of log) tc.diagnostic(line);
});

test('Genau einmal: zweiter Griff nothing_there, auch nach Export des Stands und neuer Simulation; Wiederholung ohne Delta', () => {
  const fix = hofprobe();
  const upto = indexOf(fix, 'b nimmt');
  const t = runAll(fix, hofprobeCheckpoint(fix), fix.steps.slice(0, upto + 1));
  const take = fix.steps[upto].action;
  const exported = wire(t.host.readState());
  assert.deepEqual(exported.blockEdits.find((e) => key(e.pos) === key(BUNDLE)), { pos: BUNDLE, blockId: 'block.air' });

  // neues Gerät aus dem exportierten Stand (Welt aus den Blockänderungen)
  const t2 = trio(exported, fix);
  const before = t2.host.readState();
  const again = t2.act(take);                                     // dieselbe ID: gespeichertes Ergebnis, kein Delta
  assert.deepEqual(again.result, { actorId: 'b', actionId: take.actionId, accepted: true, reason: null, rev: 10 });
  assert.equal(again.delta, null);
  assert.deepEqual(t2.host.readState(), before, 'Wiederholung ändert nichts');
  const second = t2.act({ ...take, actionId: take.actionId + 1 });
  assert.deepEqual([second.result.accepted, second.result.reason, second.result.rev], [false, 'nothing_there', 11]);
  // auch die Halterin greift ins Leere
  assert.equal(t2.act({ actorId: 'a', actionId: 99, kind: 'seed.take', payload: { pos: BUNDLE } }).result.reason, 'nothing_there');
  const end = t2.same('nach Export');
  assert.equal(inventoryOf(end, 'a').items[SEED], 3);
  assert.equal(inventoryOf(end, 'b').items[SEED], 3);
});

test('Nur die andere Figur nimmt: own_thread, Rollen tauschbar, zwei Halterinnen, erloschener Faden', () => {
  const fix = hofprobe();
  const thread = (pos) => ({ target: [12.5, 1.5, 2], pos, tick: 0 });
  const P1 = [13.5, 1, 3.5], NEAR = [11.5, 1, 3.5], H1 = [10.5, 1, 4.5];
  const cp = (threads, posA, posB) => {
    const c = hofprobeCheckpoint(fix);
    c.actors.a.pos = posA; c.actors.b.pos = posB;
    c.records.thread = threads;
    return c;
  };
  const take = (t, actorId, actionId) => t.act({ actorId, actionId, kind: 'seed.take', payload: { pos: BUNDLE } }).result;

  // b hält, b greift selbst: own_thread; a holt: beide je drei
  let t = trio(cp({ b: thread(P1) }, NEAR, P1), fix);
  assert.equal(take(t, 'b', 1).reason, 'own_thread');
  const ok = take(t, 'a', 1);
  assert.equal(ok.accepted, true);
  let s = t.same('Rollen getauscht');
  assert.deepEqual(inventoryOf(s, 'a'), { items: { [PLANK]: 4, [SEED]: 3 } }, 'a ohne Leiste: nur Menge');
  assert.deepEqual(inventoryOf(s, 'b'), { items: { [PLANK]: 4, [SEED]: 3 }, bar: [PLANK, SEED, null, null, null, null, null, null, null] }, 'b: Saat auf den ersten freien Platz');
  assert.deepEqual(t.deltas.at(-1).records.map((r) => r.id), ['a', 'b', 'a'], 'Inventare nach ID, dann lastActions');

  // beide halten: jede Nehmende teilt mit der ersten anderen Halterin
  t = trio(cp({ a: thread(H1), b: thread(P1) }, H1, P1), fix);
  assert.equal(take(t, 'b', 1).accepted, true);
  s = t.same('zwei Halterinnen');
  assert.equal(inventoryOf(s, 'a').items[SEED], 3);
  assert.equal(inventoryOf(s, 'b').items[SEED], 3);

  // die Halterin ist weiter als THREAD_SLACK weggegangen: Faden erloschen, Datensatz bleibt
  t = trio(cp({ a: thread(H1) }, [H1[0] + 1.2, 1, H1[2]], P1), fix);
  assert.equal(take(t, 'b', 1).reason, 'not_lit');
  assert.ok(t.same('erloschen').records.thread.a, 'Datensatz bleibt');
  // innerhalb von THREAD_SLACK wirkt er
  t = trio(cp({ a: thread(H1) }, [H1[0] + 0.9, 1, H1[2]], P1), fix);
  assert.equal(take(t, 'b', 1).accepted, true);

  // Licht auf eine andere Stelle: das Bündel liegt außerhalb von THREAD_GLOW
  t = trio(cp({ a: { target: [12.5, 1.5, 6], pos: H1, tick: 0 } }, H1, P1), fix);
  assert.equal(take(t, 'b', 1).reason, 'not_lit');
});

test('Ohne Freischaltung (Prüfdaten locked): ab Phase 2 nur der Faden gesperrt, Hacken und Säen frei, Prüfreihenfolge ohne locked', () => {
  const fix = hofprobe();
  const cp = hofprobeCheckpoint(fix, { locked: true });
  const log = [];
  const t = runAll(fix, cp, fix.locked, log);
  const s = t.same('locked');
  assert.equal(s.records.story, undefined, 'reguläre Welt ohne story');
  assert.deepEqual(s.records.field, { '1,0,1': { pos: [1, 0, 1], tilled: 0 } }, 'Hacken geht ohne Freischaltung (11.3)');
  assert.deepEqual(s.records.energy.b, { value: 95, max: 100 }, 'von Hand kostet Hacken 5');
  let id = 10;
  const res = (actorId, kind, payload) => { const r = t.act({ actorId, actionId: ++id, kind, payload }).result; return r.reason ?? 'ok'; };
  assert.equal(res('b', 'farm.sow', { pos: [1, 0, 1], itemId: SEED }), 'no_material', 'Säen ohne Freischaltung, nur ohne Saat');
  assert.equal(res('b', 'farm.till', { pos: [0, -1, 0] }), 'out_of_bounds');
  assert.equal(res('b', 'farm.till', { pos: [1, 0] }), 'invalid');
  assert.equal(res('b', 'farm.sow', { pos: [1, 0, 1], itemId: PLANK }), 'invalid', 'keine Saat: invalid');
  // seed.take kennt keine Sperre: ohne Faden (thread.hold ist locked) bleibt das Bündel dunkel
  t.place({ b: [13.5, 1, 3.5] });
  assert.equal(res('b', 'seed.take', { pos: BUNDLE }), 'not_lit');
  assert.equal(t.hostWorld.getBlock(...BUNDLE), 'block.seeds');
});

test('Nutzdaten und Gründe: invalid, out_of_bounds, out_of_reach, nothing_there, not_tillable, not_soil, no_material', () => {
  const fix = hofprobe();
  const c = hofprobeCheckpoint(fix);
  c.actors.a.pos = [2.5, 1, 3.5]; c.actors.b.pos = [13.5, 1, 3.5];
  c.records.thread = { a: { target: [12.5, 1.5, 2], pos: [2.5, 1, 3.5], tick: 0 } };   // Faden irgendwo, a steht dort
  c.blockEdits = [{ pos: [3, 0, 2], blockId: 'block.soil' }];                         // Ackerboden ohne Feld
  const t = trio(c, fix);
  let id = 0;
  const res = (actorId, kind, payload) => { const r = t.act({ actorId, actionId: ++id, kind, payload }).result; return r.reason ?? 'ok'; };
  // invalid
  assert.equal(res('b', 'seed.take', {}), 'invalid');
  assert.equal(res('b', 'seed.take', { pos: [12, 1] }), 'invalid');
  assert.equal(res('b', 'seed.take', { pos: [12.5, 1, 1] }), 'invalid', 'keine ganze Zelle');
  assert.equal(res('b', 'seed.take', { pos: BUNDLE, extra: 1 }), 'invalid', 'zusätzliches Feld');
  assert.equal(res('a', 'farm.till', { pos: '1,0,1' }), 'invalid');
  assert.equal(res('a', 'farm.sow', { pos: [1, 0, 1] }), 'invalid', 'itemId fehlt');
  assert.equal(res('a', 'farm.sow', { pos: [1, 0, 1], itemId: 'item.unbekannt' }), 'invalid');
  assert.equal(res('a', 'farm.sow', { pos: [1, 0, 1], itemId: 'crop.carrot' }), 'invalid', 'Pflanze ist keine Saat');
  // checkTarget
  assert.equal(res('b', 'seed.take', { pos: [100, 1, 1] }), 'out_of_bounds');
  assert.equal(res('a', 'farm.till', { pos: [1, -1, 1] }), 'out_of_bounds');
  assert.equal(res('a', 'farm.till', { pos: [10, 0, 1] }), 'out_of_reach');
  assert.equal(res('a', 'farm.sow', { pos: [10, 0, 1], itemId: SEED }), 'out_of_reach');
  // nothing_there: kein Bündel in der Zelle (Luft und Stein)
  assert.equal(res('b', 'seed.take', { pos: [12, 1, 2] }), 'nothing_there');
  assert.equal(res('b', 'seed.take', { pos: [12, 0, 1] }), 'nothing_there');
  // not_tillable: Stein, Luft, Gras mit Block darüber, Ackerboden
  assert.equal(res('a', 'farm.till', { pos: [4, 0, 3] }), 'not_tillable');
  assert.equal(res('a', 'farm.till', { pos: [2, 1, 2] }), 'not_tillable');
  assert.equal(res('a', 'block.set', { pos: [1, 1, 1], blockId: PLANK }), 'ok');
  assert.equal(res('a', 'farm.till', { pos: [1, 0, 1] }), 'not_tillable', 'Gras mit Planke darüber');
  assert.equal(res('a', 'farm.till', { pos: [3, 0, 2] }), 'not_tillable', 'Ackerboden ist kein Gras');
  // not_soil vor no_material: Gras, Ackerboden ohne Feld; a hat keine Saat
  assert.equal(res('a', 'farm.sow', { pos: [2, 0, 1], itemId: SEED }), 'not_soil');
  assert.equal(res('a', 'farm.sow', { pos: [3, 0, 2], itemId: SEED }), 'not_soil', 'Block ohne field-Datensatz');
  assert.equal(res('a', 'farm.till', { pos: [2, 0, 1] }), 'ok');
  assert.equal(res('a', 'farm.sow', { pos: [2, 0, 1], itemId: SEED }), 'no_material');
  const s = t.same('Gründe');
  assert.deepEqual(s.records.field, { '2,0,1': { pos: [2, 0, 1], tilled: 0 } });
  assert.deepEqual(inventoryOf(s, 'a').items, { [PLANK]: 3 });
});

test('Saat ist kein Block: block.set mit Saat no_material, Bündel und Beet nicht abbaubar, Uhr landet im Feld', () => {
  const fix = hofprobe();
  const c = hofprobeCheckpoint(fix);
  c.actors.a.pos = [2.5, 1, 3.5]; c.actors.b.pos = [13.5, 1, 3.5];
  c.records.inventory.a.items[SEED] = 2;
  const t = trio(c, fix);
  let id = 0;
  const res = (actorId, kind, payload) => { const r = t.act({ actorId, actionId: ++id, kind, payload }).result; return r.reason ?? 'ok'; };
  assert.equal(res('a', 'block.set', { pos: [2, 1, 1], blockId: SEED }), 'no_material', 'Saat lässt sich nicht setzen');
  assert.equal(res('b', 'block.remove', { pos: BUNDLE }), 'not_breakable', 'Bündel nur über seed.take');
  // Uhr: die laufende Uhr der Gastgeberin landet in tilled und sown
  for (let i = 0; i < 7; i++) t.host.step(1 / 20, {});
  assert.equal(res('a', 'farm.till', { pos: [1, 0, 1] }), 'ok');
  for (let i = 0; i < 5; i++) t.host.step(1 / 20, {});
  assert.equal(res('a', 'farm.sow', { pos: [1, 0, 1], itemId: SEED }), 'ok');
  // flush überführt die Figurenstände; danach stimmen Gast und Nachspielen wieder
  const fl = t.host.flush();
  if (fl) { assert.equal(t.guest.applyDelta(wire(fl)).applied, true); t.folded = applyDelta(t.folded, wire(fl)); }
  const s = t.same('Uhr');
  assert.deepEqual(s.records.field['1,0,1'], { pos: [1, 0, 1], tilled: 7, crop: { id: 'crop.carrot', sown: 12, by: 'a' } });
  assert.equal(res('a', 'block.remove', { pos: [1, 0, 1] }), 'not_breakable', 'besätes Beet nicht abbaubar');
  assert.deepEqual(inventoryOf(t.host.readState(), 'a').items, { [PLANK]: 4, [SEED]: 1 });
});
