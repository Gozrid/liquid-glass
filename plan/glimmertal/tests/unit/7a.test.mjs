// 7a.test.mjs — Glimmertal 7A: Anschluss der Phase 7 an die Partie, reine Prüfungen.
//   node --test plan/glimmertal/tests/unit/7a.test.mjs
// Prüft, was der Anschluss in audio/sounds.js und play.js festlegt: jede Aktionsart der angeschlossenen Regeln hat eine
// Zuordnung in KIND_SOUND, echte Revisionen der Regeln und Systeme ergeben auf Gastgeberin (mit Art) und Gastgerät (ohne Art,
// kindOfDelta) genau denselben Klang, und die Partie nimmt Regeln, Systeme und gespiegelte Sammlungen auf (Quelltext von play.js,
// der in Node nicht lädt, weil er das DOM braucht). Die Szene im echten Spiel prüft browser/7a.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { APPS, mod } from '../lib.mjs';
import { placed, fallState, scene, bySlot } from '../browser/pages/7k-fixture.mjs';

const S = await import(mod('glimmer/audio/sounds.js'));
const { combatRules } = await import(mod('glimmer/sim/creatures.js'));
const { reviveRules } = await import(mod('glimmer/sim/thread.js'));
const { COMBAT } = await import(mod('glimmer/content/creatures.js'));

const PLAY = fs.readFileSync(path.join(APPS, 'glimmer/play.js'), 'utf8');
const NEW_7K = ['combat.hit', 'combat.dispel', 'combat.touch', 'combat.fall', 'combat.revive', 'combat.wake'];
const TICK = 0.05;

/** Gastgeberin mit Systemen, Gast nur mit Deltas; jede Revision geht sofort weiter. Sammelt Deltas mit ihrer Art. */
function party(state, { systems = true } = {}) {
  const host = scene(state, { host: systems });
  const guest = scene(state, { host: false });
  const seen = [];
  const relay = (delta, kind = null) => { seen.push({ delta, kind }); assert.equal(guest.sim.applyDelta(delta).applied, true); };
  return {
    seen,
    state: () => host.sim.readState(),
    steps(n) { for (let i = 0; i < n; i++) for (const { delta } of host.sim.step(TICK, {}).deltas) relay(delta); },
    act(slot, kind, payload) {
      const actorId = bySlot(host.sim.readState())[slot].id;
      const actionId = (host.sim.readState().lastActions[actorId]?.actionId ?? 0) + 1;
      const out = host.sim.submitAction({ actorId, actionId, kind, payload });
      if (out.delta) relay(out.delta, kind);
      return out;
    },
    same: () => assert.deepEqual(guest.sim.readState(), host.sim.readState()),
  };
}

/** Klang auf Gastgeberin (mit Art) und Gastgerät mit und ohne Art: alle drei gleich. → Name */
function oneSound(delta, kind) {
  const host = S.soundOfDelta(delta, kind);
  assert.equal(S.soundOfDelta(structuredClone(delta), kind), host, `${kind}: Gastgerät mit Art`);
  assert.equal(S.soundOfDelta(structuredClone(delta)), host, `${kind}: Gastgerät ohne Art (kindOfDelta ${S.kindOfDelta(delta)})`);
  return host;
}

// ---------------------------------------------------------------------------
// 7K · Gefahr und Kampf
// ---------------------------------------------------------------------------
test('7K · KIND_SOUND: jede Art aus combatRules und reviveRules, Klänge angehängt, combat.carry bewusst still', () => {
  for (const kind of [...Object.keys(combatRules), ...Object.keys(reviveRules)]) assert.ok(Object.hasOwn(S.KIND_SOUND, kind), kind);
  for (const name of Object.values(S.KIND_SOUND)) assert.ok(name === null || S.SOUNDS.includes(name), name);
  assert.equal(S.KIND_SOUND['combat.carry'], null);
  assert.deepEqual(S.SOUNDS.slice(47, 47 + NEW_7K.length), NEW_7K, 'hinter dem Block aus 7T angehängt');
  assert.ok(Object.hasOwn(S.SYSTEM_SOUND, 'sys.creatures'));
  for (const name of NEW_7K) assert.ok(S.renderSound(name).length > 0, name);
});

test('7K · play.js: Regeln, System der Gastgeberin, gespiegelte Sammlungen, Konfiguration', () => {
  assert.match(PLAY, /\.\.\.combatRules, \.\.\.reviveRules/);
  assert.match(PLAY, /systems: host \? \[daySystem, createGuardianSystem\(\{ chapters: STORY_CHAPTERS, anchor \}\), createPuzzleSystem\(\{ chapters: STORY_CHAPTERS, anchor \}\), createCreatureSystem\(\{ marks: \(records\) => storyMarks\(STORY_CHAPTERS, records, anchor\) \}\), farmSystem, createFindSystem\(\{ places \}\), paceSystem, festSystem, wishSystem, tradeSystem[,\]]/);
  assert.match(PLAY, /const COMBAT_RECORDS = \['creature', 'fight'\]/);
  assert.match(PLAY, /\.\.\.COMBAT_RECORDS[,\]]/);
  assert.match(PLAY, /creatures: creatureConfig\(\{ places, anchors \}\)/);
});

test('7K · Schlag: Treffer klingt combat.hit, ein aufgelöster Schatten combat.dispel, auf beiden Geräten gleich', () => {
  const hitWith = (weapon) => {
    const state = placed({ hour: 22 });
    const [a] = bySlot(state);
    const t = state.clock.tick;
    state.records.creature = {
      'schatten.1.0': { born: t, home: [a.pos[0], a.pos[1], a.pos[2] + 2], hp: 3, kind: 'schatten', until: t + COMBAT.LIFE },
    };
    const run = party(state, { systems: false });
    const out = run.act(0, 'combat.hit', { creatureId: 'schatten.1.0', weapon });
    assert.equal(out.result.accepted, true, out.result.reason);
    assert.equal(S.kindOfDelta(out.delta), 'combat.hit');
    run.same();
    return out.delta;
  };
  const staff = hitWith('item.weapon.staff');           // ein Treffer, der Schatten bleibt (hp 3 − 2)
  assert.ok(staff.records.some((r) => r.collection === 'creature' && r.value?.hp === 1));
  assert.equal(oneSound(staff, 'combat.hit'), 'combat.hit');
  const sword = hitWith('item.weapon.sword.copper');    // drei auf einmal: der Schatten löst sich auf
  assert.ok(sword.records.some((r) => r.collection === 'creature' && r.value === null));
  assert.equal(oneSound(sword, 'combat.hit'), 'combat.dispel');
});

test('7K · Wesen: Entstehen und Ziehen still, Berührung combat.touch, Fall combat.fall, Frieden still', () => {
  const fall = party(fallState());
  fall.steps(COMBAT.THINK + 1);
  const fell = fall.seen.find(({ delta }) => delta.cause === 'sys.creatures' && delta.records.some((r) => r.collection === 'fight' && r.value?.down));
  assert.ok(fell, 'Fall als Revision des Systems');
  assert.equal(oneSound(fell.delta, null), 'combat.fall');

  const touchState = fallState();
  for (const f of Object.values(touchState.records.fight)) f.mut = COMBAT.MUT_MAX;
  const touch = party(touchState);
  touch.steps(COMBAT.THINK + 1);
  const touched = touch.seen.find(({ delta }) => delta.cause === 'sys.creatures' && delta.records.some((r) => r.collection === 'fight'));
  assert.ok(touched, 'Berührung als Revision des Systems');
  assert.equal(oneSound(touched.delta, null), 'combat.touch');

  // reine Überlegungen ohne Kampfstand (Entstehen, Wegstück) bleiben still
  const quiet = { worldId: 'w', prevRev: 1, rev: 2, cause: 'sys.creatures', blocks: [], records: [
    { collection: 'creature', id: 'schatten.40.0', value: { kind: 'schatten', home: [0, 20, 0], born: 40, hp: 2, until: 1240 } }] };
  assert.equal(S.soundOfDelta(quiet), null);
  // „Friedlich“: Kampfstand zurück ohne hit und down
  const calm = { ...quiet, records: [{ collection: 'creature', id: 'schatten.40.0', value: null }, { collection: 'fight', id: 'a', value: { mut: 5, at: 80 } }] };
  assert.equal(S.soundOfDelta(calm), null);
});

test('7K · Wiederbeleben combat.revive, Aufwachen combat.wake, gehaltenes Licht still: auf beiden Geräten gleich', () => {
  const run = party(fallState());
  run.steps(COMBAT.THINK + 1);
  const up = run.act(1, 'thread.revive', { actorId: bySlot(run.state())[0].id });
  assert.equal(up.result.accepted, true, up.result.reason);
  assert.equal(S.kindOfDelta(up.delta), 'thread.revive');
  assert.equal(oneSound(up.delta, 'thread.revive'), 'combat.revive');

  const alone = fallState();
  delete alone.records.ability.thread;                   // niemand kann helfen: Aufwachen sofort
  const home = party(alone);
  home.steps(COMBAT.THINK + 1);
  const woke = home.act(0, 'combat.wake', {});
  assert.equal(woke.result.accepted, true, woke.result.reason);
  assert.equal(S.kindOfDelta(woke.delta), 'combat.wake');
  assert.equal(oneSound(woke.delta, 'combat.wake'), 'combat.wake');

  const light = party(placed({ hour: 22 }), { systems: false });
  const carry = light.act(0, 'combat.carry', { itemId: 'block.lantern' });
  assert.equal(carry.result.accepted, true, carry.result.reason);
  assert.equal(S.kindOfDelta(carry.delta), 'combat.carry');
  assert.equal(oneSound(carry.delta, 'combat.carry'), null);
  light.same();
});

// ---------------------------------------------------------------------------
// 7F · Pflanzen und Glimmerwesen
// ---------------------------------------------------------------------------
const { farmExtraRules } = await import(mod('glimmer/sim/farm.js'));
const { createSimulation } = await import(mod('glimmer/sim/actions.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { WORLD } = await import(mod('glimmer/content/catalog.js'));
const { creatureConfig } = await import(mod('glimmer/sim/creatures.js'));
const { RULES: RULES_7K, blocks, physics } = await import('../browser/pages/7k-fixture.mjs');
const NEW_7F = ['farm.fertilize', 'pet.adopt', 'pet.pet'];
const KIT_7F = { 'item.seed.radish': 2, 'item.fertilizer': 2, 'item.crop.glimmerberry': 2, 'item.tool.hoe.wood': 1 };

/** Wie scene() aus 7k-fixture, mit den Regeln aus 7F (Gastgeberin ohne Systeme: jede Revision stammt aus einer Aktion). */
function party7f(state) {
  const make = () => {
    const world = createWorld({ meta: state, places: state.places, edits: state.blockEdits, blocks });
    const config = { ...WORLD.config, creatures: creatureConfig({ places: state.places, anchors: world.anchors() }) };
    return createSimulation({ world, state, rules: { ...RULES_7K, ...farmExtraRules }, config, physics, blocks, systems: [] });
  };
  const host = make(), guest = make();
  return {
    act(slot, kind, payload) {
      const actorId = bySlot(host.readState())[slot].id;
      const out = host.submitAction({ actorId, actionId: (host.readState().lastActions[actorId]?.actionId ?? 0) + 1, kind, payload });
      if (out.delta) assert.equal(guest.applyDelta(out.delta).applied, true);
      return out;
    },
    state: () => host.readState(),
    same: () => assert.deepEqual(guest.readState(), host.readState()),
  };
}
const accepted = (out) => { assert.equal(out.result.accepted, true, out.result.reason); return out.delta; };

test('7F · KIND_SOUND: jede Art aus farmExtraRules, drei Klänge hinter denen aus 7K, Mitbringsel wie Einsammeln', () => {
  for (const kind of Object.keys(farmExtraRules)) assert.ok(Object.hasOwn(S.KIND_SOUND, kind), kind);
  assert.deepEqual(S.SOUNDS.slice(47 + NEW_7K.length, 47 + NEW_7K.length + NEW_7F.length), NEW_7F);
  assert.equal(S.KIND_SOUND['pet.collect'], 'farm.harvest');
  assert.ok(S.AMBIGUOUS.some((g) => g.includes('pet.adopt') && g.includes('pet.collect')));
});

test('7F · play.js: farmExtraRules, Sammlung pet, farmUseOf vor useOf, Saat nach sowSeasons', async () => {
  const { handUse } = await import(mod('glimmer/hof.js'));
  assert.match(PLAY, /\.\.\.reviveRules, \.\.\.farmExtraRules[, ]/);
  assert.match(PLAY, /\.\.\.COMBAT_RECORDS, 'pet'\]/);
  const use = PLAY.slice(PLAY.indexOf('function useNow()'), PLAY.indexOf('function atFestival()'));
  assert.ok(use.indexOf('travelUse') < use.indexOf('wildUse') && use.indexOf('wildUse') < use.indexOf('handUse(hand)'), 'Reihenfolge Ballon, Wildnis, Hof');
  // Glimmerwesen und Dünger vor dem übrigen Hof: hof.js · handUse (H16)
  const wild = { target: { hit: [1, 2, 3], blockId: 'block.grass' }, pet: { owner: 'b' }, actorId: 'a', tick: 0, today: 1, records: { pet: { b: { kind: 'pet.fox' } } } };
  assert.equal(handUse(wild).kind, 'pet.pet');
  assert.match(PLAY, /sowSeasons\(cropOfSeed\(id\)\)\.includes\(season\)/);
});

test('7F · das eigene Glimmerwesen lässt sich ansehen: seine Richtung folgt dem Weg der Figur, nicht ihrem Blick', async () => {
  const { petPose } = await import(mod('glimmer/content/farm.js'));
  const { petAt } = await import(mod('glimmer/sim/farm.js'));
  // Mit dem Blick als Richtung steht das Wesen stets im Rücken: kein Blick der eigenen Figur trifft es (Fehler im Browser gefunden)
  const owner = [0, 20, 0];
  const eye = [0, 21.62, 0];
  const ray = (yaw, pitch) => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  let hits = 0;
  for (let k = 0; k < 72; k++) {
    const yaw = (k / 72) * 2 * Math.PI;
    const pet = { id: 'pet.fox', pos: petPose({ pos: owner, yaw }, 100, 'pet.fox').pos };
    for (let p = -12; p <= 0; p++) if (petAt({ eye, dir: ray(yaw, p / 8), limit: 5, pets: [pet] })) hits += 1;
  }
  assert.equal(hits, 0, 'mit dem Blick mitgedreht: nie im Blick');
  // Bleibt die Richtung stehen (Figur steht), trifft der Blick zum Wesen hin
  const still = petPose({ pos: owner, yaw: 0 }, 100, 'pet.fox').pos;
  const dx = still[0] - eye[0], dy = still[1] + 0.3 - eye[1], dz = still[2] - eye[2];
  const toward = [Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))];
  assert.ok(petAt({ eye, dir: ray(...toward), limit: 5, pets: [{ id: 'pet.fox', pos: still }] }), 'stehendes Wesen im Blick');
  assert.match(PLAY, /yaw: petYaw\(id, p\.pos, id === actorId \? look\.yaw : p\.yaw\)/, 'Partie: Richtung des Wesens nach dem Weg');
  assert.match(PLAY, /const PET_STEP = /);
});

test('7F · Säen, Düngen, Glimmerwesen gewinnen, streicheln, Mitbringsel: ein Klang, auf beiden Geräten gleich', () => {
  const state = placed({ hour: 22, kit: KIT_7F });
  state.records.story.finale = { step: 'frei', done: ['start', 'ballon', 'aufstieg', 'inseln', 'krone', 'vereint', 'gabe', 'abspann'] };
  const [a] = bySlot(state);
  const world = createWorld({ meta: state, places: state.places, edits: state.blockEdits, blocks });
  const [x, y, z] = a.pos.map(Math.floor);
  const cells = [];
  for (const dz of [1, 2, -1, -2]) for (const dx of [-1, 0, 1]) {
    const c = [x + dx, y - 1, z + dz];
    if (world.getBlock(...c) === 'block.grass' && world.getBlock(c[0], y, c[2]) === 'block.air') cells.push(c);
  }
  assert.ok(cells.length >= 2, 'zwei Rasenzellen in Reichweite');
  const [bed, glow] = cells;
  // ein reifes Glimmerbeerenbeet (Musterzustand wie nach einigen Morgen)
  const t = state.clock.tick;
  state.blockEdits = [...state.blockEdits, { pos: glow, blockId: 'block.soil_sown' }].sort((p, q) => p.pos[1] - q.pos[1] || p.pos[2] - q.pos[2] || p.pos[0] - q.pos[0]);
  state.records.field = { ...state.records.field, [glow.join(',')]: { pos: glow, tilled: t, crop: { id: 'crop.glimmerberry', sown: t, by: a.id, days: 6, ripe: true } } };
  const run = party7f(state);
  accepted(run.act(0, 'farm.till', { pos: bed }));
  const sow = accepted(run.act(0, 'farm.sow', { pos: bed, itemId: 'item.seed.radish' }));
  assert.equal(oneSound(sow, 'farm.sow'), 'farm.sow');
  const dung = accepted(run.act(0, 'farm.fertilize', { pos: bed }));
  assert.equal(S.kindOfDelta(dung), 'farm.fertilize');
  assert.equal(oneSound(dung, 'farm.fertilize'), 'farm.fertilize');
  const adopt = accepted(run.act(0, 'pet.adopt', { pos: glow }));
  assert.equal(S.kindOfDelta(adopt), 'pet.adopt');
  assert.equal(oneSound(adopt, 'pet.adopt'), 'pet.adopt');
  const pet = accepted(run.act(1, 'pet.pet', { owner: a.id }));
  assert.equal(S.kindOfDelta(pet), 'pet.pet');
  assert.equal(oneSound(pet, 'pet.pet'), 'pet.pet');
  run.same();
  // Mitbringsel: mit Art klingt es wie Einsammeln; ohne Art nur, wenn das Wesen schon gestreichelt war (AMBIGUOUS)
  const collect = { worldId: 'w', prevRev: 1, rev: 2, cause: { actorId: a.id, actionId: 9 }, blocks: [], records: [
    { collection: 'inventory', id: a.id, value: { items: { 'item.egg': 1 } } },
    { collection: 'pet', id: a.id, value: { kind: 'pet.fox', mood: 4, since: 1, petted: 2 } }] };
  assert.equal(S.kindOfDelta(collect), 'pet.collect');
  assert.equal(oneSound(collect, 'pet.collect'), 'farm.harvest');
});

// ---------------------------------------------------------------------------------------------------------------------------
// 7N · Namen, Kleidung, Tageslänge und 7B · Baustoffe und Möbel (Bericht 7N „Für die Integration“, Bericht 7B „Offene Punkte“)
// ---------------------------------------------------------------------------------------------------------------------------
// ui/hud.js und builder/editor.js laden in Node nur mit Ersatz für util.js und kit.js (wie unit/2u.test.mjs)
const stub = (src) => `data:text/javascript,${encodeURIComponent(src)}`;
const STUBS = {
  '/assets/js/core/util.js': stub(`export const h = () => { throw new Error('kein DOM'); };
    export const coarse = { matches: false, addEventListener() {} };`),
  '/assets/js/os/kit.js': stub('export const style = () => {}; export const download = () => {};'),
};
registerHooks({
  resolve(specifier, context, next) {
    const out = next(specifier, context);
    for (const [end, url] of Object.entries(STUBS)) if (out.url.endsWith(end)) return { url, format: 'module', shortCircuit: true };
    return out;
  },
});
const HUD = fs.readFileSync(path.join(APPS, 'glimmer/ui/hud.js'), 'utf8');
const PANELS = fs.readFileSync(path.join(APPS, 'glimmer/ui/panels.js'), 'utf8');
const EDITOR = fs.readFileSync(path.join(APPS, 'glimmer/builder/editor.js'), 'utf8');

test('7N · play.js: Uhr der Welt statt fester Tageslänge, Namensschild, Editor mit Datensätzen, Namen im Abspann', () => {
  assert.match(PLAY, /const worldClock = \(\) => clockFor\(dayLengthOf\(rec\)\);/);
  assert.doesNotMatch(PLAY, /\b(DAY_TICKS|TICKS_PER_MINUTE|DAY_START)\b/, 'keine feste Tageslänge mehr in der Partie');
  assert.doesNotMatch(PLAY, /(^|[^.\w])timeOf\(/m, 'Zeit nur über die Uhr der Welt');
  assert.match(PLAY, /clock\.minuteAt\(lastTick, part\)/, 'Himmel nach der Uhr der Welt');
  assert.match(PLAY, /createVillage\(\{ world, places, records: \(\) => rec \}\)/, 'Dorf liest die Tageslänge aus den Datensätzen');
  assert.match(PLAY, /const nameTag = mountNameTag\(el\);/);
  assert.match(PLAY, /nameTag\.set\(name, xy\)/);
  assert.match(PLAY, /nameTag\.dispose\(\)/);
  assert.match(PLAY, /records: plain\(rec\), inventory: plain\(inventory\(\)\)/, 'Figuren-Editor kennt Freischaltungen');
  assert.match(PLAY, /names: Object\.fromEntries\(Object\.keys\(rec\.look\)\.map\(\(id\) => \[id, nameOf\(rec\.look\[id\]\)\]\)\)/);
  assert.match(PLAY, /addressText\(fest\.description, playerNames\(state, actorId\)\)/);
});

test('7N · Ablehnung „locked“ beim Anziehen hat einen eigenen Satz, REASONS unverändert', async () => {
  const hud = await import(mod('glimmer/ui/hud.js'));
  assert.equal(hud.reasonText('locked', 'look.set'), 'Dieses Stück habt ihr noch nicht.');
  assert.equal(hud.reasonText('locked'), hud.REASONS.locked, 'ohne Aktion der allgemeine Satz');
});

test('7N · Uhr der Welt: bei Tageslänge 10 läuft sie schneller als bei 14, Gastgeberin und Gast lesen dieselbe Länge', async () => {
  const C = await import(mod('glimmer/sim/clock.js'));
  const rec10 = { world: { info: { dayLength: 10 } } };
  const c10 = C.clockFor(C.dayLengthOf(rec10));
  const c14 = C.clockFor(C.dayLengthOf({}));
  assert.equal(c10.dayLength, 10);
  assert.equal(c14.dayLength, 14);
  const tick = 6000;
  assert.ok(c10.minuteAt(tick) > c14.minuteAt(tick), 'mehr Spielminuten je Schritt');
  assert.equal(c10.timeOf(c10.tickAt(2, 9, 30)).label, '09:30');
  assert.equal(c10.timeOf(c10.tickAt(2, 9, 30)).day, 2);
  // Der Spiegel rec der Partie muss die Sammlung world führen, sonst liest dayLengthOf(rec) immer 14 (Fehler im Browser gefunden)
  const mirrored = PLAY.match(/const MIRRORED = \[([\s\S]*?)\];/)[1];
  assert.match(mirrored, /'world'/, 'world gehört in MIRRORED');
});

test('7B · Uhr bei „Benutzen“: hof.js öffnet panel clock, play.js zeigt Zeit, Tag und Jahreszeit nach der Uhr der Welt', async () => {
  const { useOf } = await import(mod('glimmer/hof.js'));
  const { clockReading, calendarOf } = { ...(await import(mod('glimmer/content/blocks.js'))), ...(await import(mod('glimmer/sim/clock.js'))) };
  const u = useOf({ target: { hit: [1, 2, 3], blockId: 'block.clock' }, records: {} });
  assert.deepEqual(u, { panel: 'clock', pos: [1, 2, 3], verb: 'Uhr ablesen' });
  assert.match(PLAY, /if \(u\.panel === 'clock'\) \{ readClock\(\); return; \}/);
  assert.match(PLAY, /const t = worldClock\(\)\.timeOf\(lastTick\);\s+hud\.setStatus\(clockReading\(\{ \.\.\.t, \.\.\.calendarOf\(t\.day\) \}\)\.text\);/);
  const C = await import(mod('glimmer/sim/clock.js'));
  const t = C.clockFor(10).timeOf(C.clockFor(10).tickAt(16, 21, 5));
  assert.equal(clockReading({ ...t, ...calendarOf(t.day) }).text, '21:05 Uhr, Abend · Tag 16 · 2. Sommer, Jahr 1');
});

test('7B · Gliederung: Inventar mit Blockgruppen, Herstelltafel mit Gruppenreihe, Baumeister-Palette in Seiten je Gruppe', async () => {
  const B = await import(mod('glimmer/content/blocks.js'));
  const hud = await import(mod('glimmer/ui/hud.js'));
  // hud.js reicht die Gruppen weiter, panels.js bleibt bei seinen erlaubten Importen (2u)
  assert.equal(hud.blockGroupOf, B.groupOf);
  assert.equal(hud.blockGroups, B.groupIds);
  assert.equal(hud.BLOCK_GROUPS, B.BLOCK_GROUPS);
  assert.match(HUD, /h\('h5\.glim-inv-sub', \{ dataset: \{ blockGroup: p\.id \} \}, p\.name\)/);
  assert.match(PANELS, /dataset: \{ act: 'group', group: g\.id \}, 'aria-pressed'/);
  assert.match(PANELS, /export const CRAFT_GROUP_MIN = 12;/);
  // 7U-Editor: Raster gleich breiter Felder statt flex-wrap; es bricht weiter um, die Mindestbreite ist auf die Reihe begrenzt
  assert.match(PANELS, /\.glim-pan-groups \{ flex: none; display: grid; grid-template-columns: repeat\(auto-fill, minmax\(min\(100%, [\d.]+em\), 1fr\)\);/,
    'Reihe bricht um: kein waagrechter Überlauf, gleich breite Felder');
  assert.match(EDITOR, /groupIds\(palette, blocks\)\.flatMap/);
  // Werkbank: Rezepte verteilen sich auf mehrere Gruppen, also erscheint die Reihe
  const R = await import(mod('glimmer/content/recipes.js'));
  const blocks = B.createBlocks();
  const bench = R.recipesAt('workbench');
  assert.ok(bench.length >= 60, `${bench.length} Rezepte an der Werkbank`);
  const groups = new Set(bench.map((r) => { const id = Object.keys(r.out)[0]; return id in blocks.index ? B.groupOf(id) : 'item'; }));
  assert.ok(groups.size >= 3, [...groups].join(', '));
  // Palette des Baumeisters: jede Seite gehört zu genau einer Gruppe, zusammen genau die Palette
  const { editorPalette, PAGE_SIZE } = await import(mod('glimmer/builder/editor.js'));
  const palette = editorPalette(blocks);
  const pages = B.groupIds(palette, blocks).flatMap((g) => Array.from({ length: Math.ceil(g.ids.length / PAGE_SIZE) }, (_, i) => g.ids.slice(i * PAGE_SIZE, (i + 1) * PAGE_SIZE)));
  assert.deepEqual(pages.flat().sort(), [...palette].sort());
  assert.ok(pages.every((p) => p.length <= PAGE_SIZE && new Set(p.map((id) => B.groupOf(id))).size === 1));
});

test('7N × 7F/7K · Nacht nach der Tageslänge der Welt: Glimmerwesen und Schatten um 22 Uhr auch bei 10 und 20 Minuten', async () => {
  const C = await import(mod('glimmer/sim/clock.js'));
  const F = await import(mod('glimmer/sim/farm.js'));
  const FINALE = { step: 'frei', done: ['start', 'ballon', 'aufstieg', 'inseln', 'krone', 'vereint', 'gabe', 'abspann'] };
  for (const dayLength of [10, 14, 20]) {
    const clock = C.clockFor(dayLength);
    const night = clock.tickAt(1, 22, 0);
    const noon = clock.tickAt(1, 13, 0);
    const world = { info: { name: 'Glimmertal', dayLength } };
    // 7F: wildes Wesen über einer reifen Glimmerpflanze, Anbieten mit der Glimmerbeere
    const records = { world, story: { finale: FINALE }, pet: {},
      field: { '0,19,0': { pos: [0, 19, 0], tilled: 0, crop: { id: 'crop.glimmerberry', sown: 0, by: 'a', days: 6, ripe: true } } } };
    const wild = F.wildPetProps({ records, tick: night });
    assert.equal(wild.length, 1, `wildes Wesen nachts bei ${dayLength}`);
    assert.equal(F.wildPetProps({ records, tick: noon }).length, 0, `kein wildes Wesen mittags bei ${dayLength}`);
    const use = F.farmUseOf({ pet: wild[0], held: 'item.crop.glimmerberry', records, actorId: 'a', tick: night });
    assert.equal(use?.kind, 'pet.adopt', `Anbieten nachts bei ${dayLength}`);
    // 7K: nachts außerhalb des Hofs entstehen Schatten (Systeme der Gastgeberin)
    const state = placed({ hour: 12 });
    state.records.world = { ...(state.records.world ?? {}), info: { ...(state.records.world?.info ?? {}), dayLength } };
    state.clock.tick = night;
    const run = party(state);
    run.steps(COMBAT.THINK * 6 + 1);
    const born = run.seen.some(({ delta }) => delta.records.some((r) => r.collection === 'creature' && r.value?.kind === 'schatten'));
    assert.ok(born, `Schatten entstehen nachts bei ${dayLength}`);
  }
  // 7F: pet.adopt lehnt nachts bei 10 nicht mit not_now ab
  const state = placed({ hour: 12, kit: KIT_7F });
  state.records.world = { ...(state.records.world ?? {}), info: { ...(state.records.world?.info ?? {}), dayLength: 10 } };
  state.clock.tick = C.clockFor(10).tickAt(1, 22, 0);
  state.records.story.finale = FINALE;
  const run = party7f(state);
  const out = run.act(0, 'pet.adopt', { pos: bySlot(state)[0].pos.map(Math.floor).map((v, i) => (i === 1 ? v - 1 : v)) });
  assert.notEqual(out.result.reason, 'not_now', 'nachts bei Tageslänge 10');
});

// ---------------------------------------------------------------------------
// 7G · Küche, Werkzeug, Vorkommen
// ---------------------------------------------------------------------------
const SRC = (file) => fs.readFileSync(path.join(APPS, 'glimmer', file), 'utf8');

test('7G · Tempo in der Simulation, Stärke gespiegelt, eigenes Licht und Anzeige in der Partie', () => {
  assert.match(SRC('sim/actions.js'), /stepActor\(world, physics, live\.actors\[id\], motionOf\(id\), input, h, tempoOf\(S\.records, id, live\.tick\), wet\)/);
  const mirrored = PLAY.match(/const MIRRORED = \[([\s\S]*?)\];/)[1];
  assert.match(mirrored, /'buff'/, 'buff gehört in MIRRORED');
  assert.match(PLAY, /const glow = buffLight\(rec, id, lastTick\);/, 'Licht der Stärke je Figur');
  assert.match(PLAY, /hud\.setBuff\(/);
  assert.match(SRC('ui/hud.js'), /\n {4}setBuff\(b\) \{/, 'HUD: setBuff');
});

test('7G · HUD: Stärke mit Restzeit als Text, Ablehnung no_energy beim Abbauen hat einen Satz', async () => {
  const hud = await import(mod('glimmer/ui/hud.js'));
  assert.equal(hud.buffText({ kind: 'speed', name: 'Flinke Füße', left: 125 }), 'Flinke Füße · 2:05');
  assert.equal(hud.buffText({ kind: 'light', name: 'Eigenes Licht', left: 9 }), 'Eigenes Licht · 0:09');
  assert.equal(hud.buffText(null), '');
  assert.notEqual(hud.reasonText('no_energy', 'block.remove'), 'no_energy');
});

test('7G · Ausdauer gilt auch für Hacke und Kanne (sim/farm.js), Essen am Tisch nennt den Tisch', async () => {
  const farm = SRC('sim/farm.js');
  assert.equal((farm.match(/spend\(ctx\.state, actorId, effort\(/g) || []).length, 2, 'Hacken und Gießen');
  const { useOf } = await import(mod('glimmer/hof.js'));
  const dish = 'item.food.mint_tea';
  assert.deepEqual(useOf({ target: { hit: [3, 20, 4], blockId: 'block.table' }, held: dish }).payload, { itemId: dish, pos: [3, 20, 4] });
  assert.deepEqual(useOf({ held: dish }).payload, { itemId: dish }, 'ohne Tisch wie bisher');
});

test('7G · Läden zeigen Angebote nach Jahreszeit und Finale (offerOpen in shopOffers)', async () => {
  const { shopView } = await import(mod('glimmer/sim/trade.js'));
  const C = await import(mod('glimmer/sim/clock.js'));
  const village = { personAt: (id) => ({ id, pos: [0, 20, 0] }) };
  const ctx = (day, records = {}) => ({ state: { records, clock: { tick: C.tickAt(day, 9, 0) } }, world: { inBounds: () => true },
    actor: { pos: [0, 20, 0] }, config: { village, reach: 5 } });
  const has = (view, id) => view.buy.some((o) => o.itemId === id);
  assert.ok(has(shopView(ctx(1), 'rosweth'), 'item.seed.radish'), 'Frühling: Radieschen');
  assert.ok(!has(shopView(ctx(15), 'rosweth'), 'item.seed.radish'), 'Sommer: keine Radieschen');
  assert.ok(has(shopView(ctx(1), 'rosweth'), 'item.seed.carrot'), 'alte Angebote ohne Zusatz bleiben');
  assert.ok(!has(shopView(ctx(5), 'fabius'), 'item.seed.glimmerberry'), 'vor dem Finale');
  assert.ok(has(shopView(ctx(5, { story: { finale: { done: ['abspann'] } } }), 'fabius'), 'item.seed.glimmerberry'), 'nach dem Finale');
});

// ---------------------------------------------------------------------------
// 7M · Karte und Geschichte
// ---------------------------------------------------------------------------
test('7M · KIND_SOUND: Markieren, Umbenennen, Entfernen leise mit ui.tap, auf beiden Geräten gleich; Systeme still', async () => {
  const { mapRules } = await import(mod('glimmer/sim/map.js'));
  for (const kind of Object.keys(mapRules)) assert.ok(Object.hasOwn(S.KIND_SOUND, kind), kind);
  for (const id of ['sys.map', 'sys.friendship']) assert.equal(S.SYSTEM_SOUND[id], null, id);
  const ctx = { world: { inBounds: () => true }, state: { rev: 4, records: {}, clock: { tick: 100 } } };
  const delta = (out, actionId) => ({ rev: 5, cause: { actorId: 'a', actionId }, records: [...out.records, { collection: 'lastActions', id: 'a', value: { actionId, accepted: true } }] });
  const mark = mapRules['map.mark'](ctx, { actorId: 'a', payload: { pos: [1, 20, 2], name: 'Pilze' } });
  assert.equal(oneSound(delta(mark, 1), 'map.mark'), 'ui.tap');
  ctx.state.records = { mapMark: { m5: mark.records[0].value } };
  assert.equal(oneSound(delta(mapRules['map.rename'](ctx, { payload: { id: 'm5', name: 'Steinpilze' } }), 2), 'map.rename'), 'ui.tap');
  assert.equal(oneSound(delta(mapRules['map.unmark'](ctx, { payload: { id: 'm5' } }), 3), 'map.unmark'), 'ui.tap');
  assert.equal(S.soundOfDelta({ rev: 6, cause: 'sys.map', records: [{ collection: 'mapSeen', id: 'main', value: {} }] }), null);
});

test('7M · play.js: Sammlungen, Regeln, Systeme (mit Wesen), Tagebuch mit Karte und Inschriften, Steinhälften, Neuigkeiten', () => {
  const mirrored = PLAY.match(/const MIRRORED = \[([\s\S]*?)\];/)[1];
  assert.match(mirrored, /'mapSeen', 'mapMark'/);
  assert.match(PLAY, /\.\.\.mapRules/);
  assert.match(PLAY, /systems: host \? \[daySystem, createGuardianSystem\(\{ chapters: STORY_CHAPTERS, anchor \}\), createPuzzleSystem\(\{ chapters: STORY_CHAPTERS, anchor \}\), createCreatureSystem\(\{ marks: \(records\) => storyMarks\(STORY_CHAPTERS, records, anchor\) \}\), farmSystem, createFindSystem\(\{ places \}\), paceSystem, festSystem, wishSystem, tradeSystem, createMapSystem\(\{ places \}\), friendshipSystem, createBuildSystem\(\{ anchor \}\)\]/);
  assert.match(PLAY, /const valley = createValleyMap\(\{ world, blocks, places \}\);/);
  assert.match(PLAY, /map: valley,/);
  assert.match(PLAY, /valley\.changed\(delta\.blocks\)/);
  assert.match(PLAY, /valley\.dispose\(\)/);
  assert.match(PLAY, /lore: LORE,/);                         // seit G3 auch ohne Wildnis
  assert.match(PLAY, /stone: stoneGlow\(/);
  assert.match(PLAY, /recipeLock\(recipe\.id, rec\) \|\| friendRecipeLock\(recipe\.id, rec\)/);
  assert.match(PLAY, /friendNews\(/);
});

test('7M · Rezeptsperre der Freundschaft wirkt in der Regel und in der Werkbankliste', async () => {
  const crafting = SRC('sim/crafting.js');
  assert.match(crafting, /recipeLock\(recipe\.id, ctx\.state\.records\) \|\| friendRecipeLock\(recipe\.id, ctx\.state\.records\)/);
  const { friendRecipeLock } = await import(mod('glimmer/sim/village.js'));
  assert.notEqual(friendRecipeLock('recipe.food.honey_milk', {}), '', 'ohne Ruf gesperrt');
  assert.equal(friendRecipeLock('recipe.food.honey_milk', { villageReputation: { anselm: { value: 99 } } }), '', 'mit Ruf offen');
});

test('7A · Tier im Blick nur in Reichweite der Regel: animalAt mit reach misst wie reachesAnimal vom Auge zum Fußpunkt', async () => {
  const H = await import(mod('glimmer/hof.js'));
  const F = await import(mod('glimmer/content/farm.js'));
  const chicken = { id: 'a1', kind: 'animal.chicken', home: [0, 20, 0], mood: 3 };
  const tick = 1234;
  const foot = F.animalPose(chicken, tick).pos;
  // Auge 1,62 über dem Boden, Blick waagrecht durch die Mitte des Tiers: Mitte 4,4 entfernt, Fußpunkt gut 4,5
  const eye = [foot[0], foot[1] + 1.62, foot[2] + 4.2];
  const dir = (() => { const c = [0, H.ANIMAL_LIFT - 1.62, -4.2]; const n = Math.hypot(...c); return c.map((v) => v / n); })();
  const footDist = Math.hypot(0, 1.62, 4.2);
  assert.ok(footDist > 4.5 && footDist < 4.6);
  assert.equal(H.animalAt({ eye, dir, limit: 4.5, animals: { a1: chicken }, tick })?.id, 'a1', 'ohne reach wie bisher (Mitte im Strahl)');
  assert.equal(H.animalAt({ eye, dir, limit: 4.5, animals: { a1: chicken }, tick, reach: 4.5 }), null, 'Fußpunkt außer Reichweite der Regel');
  assert.equal(H.animalAt({ eye, dir, limit: 4.6, animals: { a1: chicken }, tick, reach: 4.6 })?.id, 'a1');
  assert.match(PLAY, /animalAt\(\{[^}]*reach: config\.reach/);
});

// Stufe J der Szenen: Ein zweiter Schlag derselben Figur meldete in der Welt „schau morgen wieder“.
test('Wächter und Ballonkorb: Die Ablehnung nennt den Grund dieses Augenblicks', async () => {
  const { storyReason } = await import(mod('glimmer/ui/hud.js'));     // Satzwahl seit den Korrekturen B1, alle Zeilen in k11.test.mjs
  assert.match(storyReason('not_ready', { kind: 'story.strike' }), /Weicht aus, bis das Licht frei liegt/);
  assert.match(storyReason('partner_away', { kind: 'story.agree' }), /beide/);
});
