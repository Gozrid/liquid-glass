// k31 · G3 roter Faden und Inschriften im Hauptweg, W3 alle 14 Inschriften in jeder Welt, G18 Verlauf als Nacherzählung
//   node --test plan/glimmertal/tests/unit/k31.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { mod } from '../lib.mjs';
import { atStep, partie } from '../fixtures/geschichte.mjs';

const load = (file) => import(mod(`glimmer/${file}`));
const { STORY_CHAPTERS, blockTable } = await load('content/catalog.js');
const { SCENES } = await load('scene/list.js');
const { LORE, LORE_BY_CHAPTER, chapterLore } = await load('content/lore.js');
const W = await load('sim/wild.js');
const { decodeWorld } = await load('save/codec.js');
const { validatePlace } = await load('place-format.js');
// Oberfläche ohne DOM laden, nur ihre reinen Hilfen (wie k11.test.mjs)
const source = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
const stubs = {
  '/assets/js/core/util.js': source("export const h = () => { throw new Error('kein DOM'); }; export const coarse = { matches: false, addEventListener() {} }; export const reducedMotion = coarse;"),
  '/assets/js/os/kit.js': source('export const style = () => {};'),
};
const hook = registerHooks({ resolve(specifier, context, next) {
  const result = next(specifier, context);
  for (const [file, url] of Object.entries(stubs)) if (result.url.endsWith(file)) return { url, format: 'module', shortCircuit: true };
  return result;
} });
const { journalHistory, journalLore } = await load('ui/journal.js');
hook.deregister();

const blocks = blockTable();
const saved = (name) => decodeWorld(readFileSync(new URL(`../fixtures/saves/${name}.glimmertal.world`, import.meta.url), 'utf8'), { blocks, validatePlace });

// ---------------------------------------------------------------------------
// G3 · Der rote Faden
// ---------------------------------------------------------------------------
/** Der Hauptweg in der Reihenfolge des Spiels: Text des Schritts, danach die Szenen, die er auslöst (auch über eine andere Szene). */
function mainPath() {
  const out = [];
  const scene = (s) => {
    for (const b of s.beats) if (b.text) out.push({ at: s.id, who: b.say ?? null, text: b.text });
    for (const next of SCENES.filter((n) => n.after?.scene === s.id)) scene(next);
  };
  for (const chapter of Object.values(STORY_CHAPTERS).filter((c) => c.id !== 'folgejahr')) for (const step of chapter.steps) {
    out.push({ at: `${chapter.id}/${step.id}`, step: true, text: `${step.title}. ${Object.values(step.text).join(' ')}` });
    for (const s of SCENES.filter((n) => n.after?.chapter === chapter.id && n.after.step === step.id)) scene(s);
  }
  return out;
}

test('G3: Leuchtbaum, Former, Krone und Schatten erklärt der Hauptweg, bevor ein Schritt sie voraussetzt', () => {
  const path = mainPath();
  // Wort → Szene, die es erklärt, und der erste Schritt, der es braucht
  for (const [word, scene, needs] of [
    [/Leuchtbaum/, 'prolog.empfang', 'daemmermoor/frei'],
    [/\bFormer/, 'prolog.lindhain', 'altwald/schrein'],
    [/\bKrone\b/, 'altwald.vogelrufe', 'daemmermoor/frei'],
    [/Glimmerfaden|\bFaden\b/, 'prolog.glimmstein', 'altwald/schrein'],
  ]) {
    const told = path.findIndex((e) => word.test(e.text) && !e.step);
    const used = path.findIndex((e) => word.test(e.text) && e.step);
    assert.equal(path[told].at, scene, String(word));
    assert.equal(path[used].at, needs, String(word));
    assert.ok(told < used, `${word}: erklärt an ${told}, gebraucht an ${used}`);
  }
  const shadows = path.find((e) => /Schatten/.test(e.text) && !e.step);
  assert.deepEqual([shadows.at, shadows.who], ['daemmermoor.heimweg', 'moorwaechterin']);
});

test('G3: Jeder Satz der Tabelle steht im Wortlaut in seiner Szene und bei der richtigen Stimme', () => {
  const TABLE = [
    ['prolog.empfang', 'hedda', ['Ihr lebt! Und euer Stein leuchtet noch. So ein Licht habe ich hier lange nicht gesehen.',
      'Früher kam es vom Leuchtbaum, durch die Wurzeln bis in jeden Keller. Jetzt wird es jedes Jahr dunkler.',
      'Der Hof Weidenhang steht leer. Bleibt, so lange ihr wollt. Euren Ballon ziehen wir auf die Wiese dahinter.']],
    ['prolog.lindhain', 'mira', ['Die Former haben dieses Tal gebaut, Block für Block. Dann sind sie gegangen.',
      'Ihre Wächter sind geblieben. Aber seit der Baum müde wird, erkennen sie niemanden mehr.']],
    ['prolog.glimmstein', null, ['Der Glimmstein zerbricht. In jeder Hälfte bleibt ein Licht.', 'Kommen sich die Hälften nah, spannt sich ein Faden.']],
    ['altwald.erwachen', 'wurzelwaechter', ['Kein Licht. Kein Weg. Wer seid ihr?']],
    ['altwald.vogelrufe', 'wurzelwaechter', ['Folgt den Wurzeln. Sie führen zum Baum, und seine Krone steht über den Wolken.']],
    ['spiegelsee.waechter', 'schleusenwaechter', ['Ohne Licht vergisst der See. Zuerst die Lieder, dann die Häuser.']],
    ['kammgebirge.herz', 'steinwaechter', ['Ich hielt den Berg zu, damit das letzte Licht nicht versiegt. Jetzt haltet ihr es.']],
    ['daemmermoor.rufe', 'moorwaechterin', ['Wo ist der Baum?', 'Ich finde den Baum nicht.']],       // zwei Abschnitte, ein Satz der Tabelle
    ['daemmermoor.heimweg', 'moorwaechterin', ['Ich suchte das Licht im Nebel, und die Schatten gingen mit mir. Sie sind nur verirrt, so wie ich.',
      'Euer Stein war einmal das Herz der Krone. Bringt ihn heim.']],
    ['finale.sturmwaechter', 'sturmwaechter', ['Die Krone schläft. Allein lasse ich niemanden zu ihr.']],
    ['finale.versoehnung', 'sturmwaechter', ['Zwei. Ihr seid wirklich zwei.']],
    ['finale.stein', null, ['Zwei Hälften, ein Stein. Das Herz der Krone schlägt wieder.']],
  ];
  for (const [id, who, lines] of TABLE) {
    const scene = SCENES.find((s) => s.id === id);
    assert.ok(scene, id);
    for (const line of lines) {
      const beat = scene.beats.find((b) => b.text === line);
      assert.ok(beat, `${id}: ${line}`);
      assert.equal(beat.say ?? null, who, `${id}: ${line}`);
      assert.equal(beat.when, undefined, `${id}: in beiden Spielweisen`);
    }
  }
});

test('G3: Fünf Inschriften gelten mit ihrem Kapitel als gelesen, ohne Datensatz und ohne Fund. Nach dem Dämmermoor sind es vier', () => {
  for (const [id, { chapter, step }] of Object.entries(LORE_BY_CHAPTER)) {
    assert.ok(LORE.some((e) => e.id === id), id);
    assert.ok(STORY_CHAPTERS[chapter].steps.some((s) => s.id === step), `${chapter}/${step}`);
  }
  const g = partie({ records: { story: atStep('altwald', 'auftakt'), storySettings: { main: { peaceful: true } }, ability: { thread: { from: 'prolog' } } },
    items: { 'block.plank': 20, 'block.ore_glimmer': 2, 'item.cloth': 2 } });
  const read = () => journalLore(LORE, g.st().records).filter((e) => e.read).map((e) => e.id.slice(-2));
  assert.deepEqual(read(), []);
  for (const [chapter, step, want] of [['spiegelsee', 'auftakt', ['03']], ['kammgebirge', 'auftakt', ['03', '07']],
    ['daemmermoor', 'auftakt', ['03', '07', '08']], ['finale', 'auftakt', ['03', '07', '08', '10']], ['finale', 'krone', ['03', '07', '08', '10', '14']]]) {
    g.until(chapter, step);
    assert.deepEqual(read(), want, `${chapter}/${step}`);
  }
  assert.deepEqual(g.st().records.lore ?? {}, {}, 'kein Datensatz');
  assert.deepEqual(W.loreJournal(g.st()).map((e) => [e.id.slice(-2), e.by, e.tick]), read().map((id) => [id, null, null]));
  const tree = journalLore(LORE, g.st().records)[2];
  assert.deepEqual([tree.text, tree.by, tree.chapter], [LORE[2].text, null, 'altwald']);
});

test('G3: Auch laufende Welten aus 1.1 bekommen die Inschriften ihrer Kapitel, ein alter Fund behält seinen Namen und Tag', () => {
  assert.deepEqual(Object.keys(LORE_BY_CHAPTER).filter((id) => chapterLore(id, saved('tal-frueh-1.1').records)), []);
  assert.deepEqual(Object.keys(LORE_BY_CHAPTER).filter((id) => chapterLore(id, saved('tal-mitte-1.1').records)), ['inschrift.03']);
  const wide = saved('tal-weit-1.1').records, entries = journalLore(LORE, wide);
  assert.ok(Object.keys(LORE_BY_CHAPTER).every((id) => entries.find((e) => e.id === id).read));
  assert.ok(Object.keys(wide.lore).length > 0);
  for (const [id, { by, tick }] of Object.entries(wide.lore)) assert.deepEqual([entries.find((e) => e.id === id).by, entries.find((e) => e.id === id).tick], [by, tick]);
  assert.equal(chapterLore('inschrift.03', {}), null);
  assert.equal(chapterLore('inschrift.01', wide), null);
});

// ---------------------------------------------------------------------------
// W3 · Alle 14 Inschriften in jeder Welt, in der richtigen Reihenfolge
// ---------------------------------------------------------------------------
const plain = (v) => JSON.parse(JSON.stringify(v));
const NINE = ['01', '02', '04', '05', '06', '09', '11', '12', '13'].map((n) => `inschrift.${n}`);
/** Steine der Gebiete einer Welt: Zelle der Inschrift, darunter der Formerstein. */
const stonesOf = (places) => places.flatMap(({ origin, place }) => {
  const stone = place.palette.indexOf('block.inscription');
  return stone < 0 ? [] : place.cells.filter((c) => c[3] === stone).map((c) => origin.map((n, i) => n + c[i]));
});
const { REGIONS, storyWorld, WORLD } = await load('content/catalog.js');
const placesOf = () => [...storyWorld().places, ...REGIONS.map(({ origin, place }) => ({ origin: [...origin], place }))];
/** Regel lore.read an einem Stein, ohne Weg dorthin: Die Figur steht davor. */
function reader(state, blockAt) {
  const world = { inBounds: () => true, getBlock: blockAt }, physics = { BODY: { eye: 1.62, radius: 0.3, height: 1.8 } };
  return (pos, actorId = 'a') => {
    const actor = { id: actorId, pos: [pos[0] + 0.5, pos[1] - 1, pos[2] + 1.8] };
    const out = W.wildRules['lore.read']({ state, world, blocks, physics, actor, config: { reach: 5 } }, { actorId, payload: { pos } });
    assert.ok(!out.reject, `${pos}: ${out.reject}`);
    for (const r of out.records ?? []) (state.records.lore ??= {})[r.id] = plain(r.value);
    return out;
  };
}

test('W3: Elf Steine stehen an ihren Plätzen, jeder auf einem Formerstein, vier Gebiete', () => {
  assert.deepEqual(W.STONE_LORE, NINE);
  assert.deepEqual(stonesOf(placesOf()).map((p) => [p[0], p[1] - 1, p[2]].join()).sort(), ['-10,20,57', '10,20,57', '20,20,38', '33,13,57', '-31,20,29', '-20,20,33', '-35,20,25',
    '22,20,-25', '41,46,-40', '49,47,-34', '60,53,-52'].sort());
  const g = partie();
  for (const [x, y, z] of stonesOf(placesOf())) {
    assert.deepEqual([y, y - 1].map((h) => g.world().getBlock(x, h, z)), ['block.inscription', 'block.former_stone']);
    assert.equal(g.world().getBlock(x, y + 1, z), 'block.air');
    assert.equal(blocks.list[g.world().getIndex(x, y - 2, z)].solid, true, `${x},${y},${z} steht auf festem Boden`);
  }
});

test('W3: 100 Startwerte, alle Generatoren: Neun Inschriften in Reihenfolge ohne eine Ruine, auch wenn zwei Steine verbaut sind', () => {
  const stones = stonesOf(placesOf());
  for (const generator of [1, 2, 3]) for (let i = 0; i < 100; i++) {
    const seed = (Math.imul(i + 1, 0x9e3779b1) ^ 0x5bd1e995) >>> 0;
    const state = { seed, generator, clock: { tick: 50 + i }, records: {} };
    // beliebige Reihenfolge, zwei beliebige Steine fehlen
    const order = [...stones].sort((a, b) => ((Math.imul(a[0] * 31 + a[2], seed) >>> 0) - (Math.imul(b[0] * 31 + b[2], seed) >>> 0)));
    const gone = order.splice(i % 9, 2);
    assert.equal(gone.length, 2);
    const read = reader(state, () => 'block.inscription');
    order.forEach((pos, n) => {
      const use = W.wildUse({ state, blockId: 'block.inscription', pos });
      assert.deepEqual([use.lore.id, use.lore.read], [NINE[n], false], `${seed} Stein ${n}`);
      read(pos, n % 2 ? 'b' : 'a');
      assert.deepEqual(state.records.lore[NINE[n]], { by: n % 2 ? 'b' : 'a', tick: 50 + i, pos });
    });
    assert.deepEqual(Object.keys(state.records.lore).sort(), NINE);
    // jeder Stein behält, was auf ihm stand, und ein zweites Lesen ändert nichts
    const before = JSON.stringify(state.records.lore);
    order.forEach((pos, n) => { assert.equal(W.stoneLore(state, pos), NINE[n]); assert.deepEqual(read(pos, 'b'), {}); });
    assert.equal(JSON.stringify(state.records.lore), before);
    // alles gelesen: die übrigen Steine zeigen die ihrer Stelle
    for (const pos of gone) assert.equal(W.stoneLore(state, pos), W.loreAt(seed, pos, generator));
  }
});

test('W3: Alte Einträge ohne pos bleiben gelesen und stehen weiter an ihrer Ruine, die neuen Steine zeigen nur Neues', async () => {
  const { wildSites } = await load('world/terrain.js');
  for (let i = 0; i < 40; i++) {
    const seed = (Math.imul(i + 1, 0x9e3779b1) ^ 0x5bd1e995) >>> 0, generator = 2;
    const ruins = wildSites({ seed, generator, bounds: WORLD.bounds }).ruins.map((r) => r.inscription);
    const old = Object.fromEntries(ruins.map((pos) => [W.loreAt(seed, pos, generator), { by: 'a', tick: 7 }]));
    const state = { seed, generator, clock: { tick: 900 }, records: { lore: plain(old) } };
    const read = reader(state, () => 'block.inscription');
    for (const pos of ruins) { assert.equal(W.stoneLore(state, pos), W.loreAt(seed, pos, generator)); assert.deepEqual(read(pos), {}); }
    assert.deepEqual(state.records.lore, old);
    const open = NINE.filter((id) => !old[id]);
    // jeder Stein bringt etwas Neues, bis alle neun gelesen sind, auch mit zwei verbauten
    for (const pos of stonesOf(placesOf()).slice(2, 2 + open.length)) read(pos);
    assert.ok(NINE.every((id) => state.records.lore[id]), `${seed}: ${Object.keys(state.records.lore)}`);
    for (const [id, value] of Object.entries(old)) assert.deepEqual(state.records.lore[id], value);
  }
  // tal-weit-1.1 ist so eine Welt
  const wide = saved('tal-weit-1.1'), was = plain(wide.records.lore), read = reader(wide, () => 'block.inscription');
  for (const pos of stonesOf(placesOf())) read(pos);
  assert.ok(LORE.every((e) => journalLore(LORE, wide.records).find((r) => r.id === e.id).read), 'alle 14 lesbar');
  for (const [id, value] of Object.entries(was)) assert.deepEqual(wide.records.lore[id], value);
});

test('W3: Die Steine versperren nichts. Alle Anker und Steine sind erreichbar, wenn die Tore offen sind', async () => {
  const B = await import(new URL('../../berichte/review/2026-12-22/welt/basis.mjs', import.meta.url));
  const stones = stonesOf(B.places);
  // Tore und Brücken, die ein Schritt öffnet
  const at = new Map(B.places.flatMap(({ origin, place }) => place.anchors.map((a) => [`${place.id}/${a.id}`, a.pos.map((n, i) => n + origin[i])])));
  const gates = Object.values(STORY_CHAPTERS).flatMap((c) => c.steps.flatMap((s) => (s.then ?? []).filter((e) => ['openPassage', 'bridge'].includes(e.op))
    .flatMap((e) => e.offsets.map((o) => ({ pos: o.map((n, i) => n + at.get(`${s.mark.placeId}/${s.mark.anchorId}`)[i]), solid: e.op === 'bridge' ? 1 : 0 })))));
  for (const [i, seed] of B.SEEDS(6).entries()) {
    const w = B.build(seed, { generator: 1 + i % 3 });
    for (const { pos, solid } of gates) w.solid[B.at(...pos)] = solid;
    const reach = () => [[-3, 20, -3], at.get('himmelsinseln/korb-inseln')].map((from) => B.walkFrom(w, from));
    const after = reach();
    for (const [x, y, z] of stones) assert.ok(after.some((d) => B.near(d, [x, y - 1, z], 1, 1) < Infinity), `${seed}: Stein ${x},${y},${z}`);
    for (const [x, y, z] of stones) for (const h of [y, y - 1]) w.solid[B.at(x, h, z)] = 0;
    const before = reach();
    for (const [id, pos] of at) assert.deepEqual(after.map((d) => B.near(d, pos, 0, 0) < Infinity), before.map((d) => B.near(d, pos, 0, 0) < Infinity), `${seed} ${id}`);
    // jede Zelle, die vorher begehbar war, ist es noch, außer den Steinen selbst
    const own = new Set(stones.flatMap(([x, y, z]) => [B.at(x, y, z), B.at(x, y - 1, z)]));
    for (const k of [0, 1]) before[k].forEach((d, cell) => { if (d < Infinity && !own.has(cell)) assert.ok(after[k][cell] < Infinity, `${seed} ${B.cellOf(cell)}`); });
  }
});

test('W3: In bestehenden Welten erscheinen die Steine, eigene Blöcke bleiben, und keine Figur steckt fest', async () => {
  const { liftOf } = await load('save/lift.js'), { applyDelta: applied } = await load('state.js');
  const { createWorld } = await load('world/chunks.js');
  const { storyPlacement, regionPlacements } = await load('save/migrations.js');
  const worldOf = (state) => {
    const wood = storyPlacement(state), more = regionPlacements(state, wood), has = new Set(state.places.map((p) => p.place.id));
    const places = [...state.places, ...more.filter((p) => !has.has(p.place.id))];
    return { places, world: createWorld({ meta: state, places, blocks, edits: state.blockEdits }) };
  };
  for (const name of ['tal-frueh-1.1', 'tal-mitte-1.1', 'tal-weit-1.1', 'lindhain-nach-dem-abspann-0.95', 'lindhain-0.7']) {
    const state = saved(name), after = applied(state, liftOf(state)), { world, places } = worldOf(after);
    const stones = stonesOf(places), own = new Map(after.blockEdits.map((e) => [e.pos.join(), e.blockId]));
    assert.equal(stones.length, 11, name);
    for (const p of stones) assert.equal(world.getBlock(...p), own.get(p.join()) ?? 'block.inscription', `${name} ${p}`);
    assert.ok(stones.filter((p) => world.getBlock(...p) === 'block.inscription').length >= 9, name);
    if (name === 'lindhain-0.7') continue;               // bekommt die Gebiete erst jetzt, sie weichen Figuren und Bauten aus
    // Eine Figur steht beim Sichern genau dort, ein eigener Block auf einem anderen Stein
    const stuck = plain(state), id = Object.keys(stuck.actors)[0], [x, y, z] = stones[4], mine = stones[6];
    stuck.actors[id].pos = [x + 0.5, y - 1, z + 0.5];
    stuck.blockEdits = [...stuck.blockEdits.filter((e) => e.pos.join() !== mine.join()), { pos: mine, blockId: 'block.plank' }]
      .sort((a, b) => a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2] || a.pos[0] - b.pos[0]);
    const freed = applied(stuck, liftOf(stuck)), there = worldOf(freed).world;
    assert.deepEqual([there.getBlock(x, y - 1, z), there.getBlock(x, y, z)], ['block.air', 'block.air'], name);
    assert.equal(there.getBlock(...mine), 'block.plank', name);
    assert.equal(stones.filter((p) => there.getBlock(...p) === 'block.inscription').length >= 9, true, name);
    assert.equal(liftOf(freed), null, 'zweimal heben ändert nichts');
  }
});

// ---------------------------------------------------------------------------
// G18 · Der Verlauf erzählt nach
// ---------------------------------------------------------------------------
const { validateChapter, MEMORY_MAX } = await load('sim/story.js');
const { default: altwaldPlace } = await load('content/places/altwald.js');
/** Sätze, die mit einer Aufforderung beginnen: „Trefft …“, „Bringt …“. */
const commands = (text) => text.split(/(?<=[.!?:“])\s+/).map((s) => s.replace(/^[„“]+/, '').split(/[\s,]/)[0]).filter((w) => /^[A-ZÄÖÜ][a-zäöüß]+t$/.test(w) && !['Mit', 'Jetzt', 'Nicht'].includes(w));

test('G18: Jeder Schritt hat eine Erinnerung oder ausdrücklich null, höchstens 200 Zeichen, und keine ist eine Aufforderung', () => {
  const missing = [], silent = [];
  for (const chapter of Object.values(STORY_CHAPTERS)) for (const step of chapter.steps) {
    const at = `${chapter.id}/${step.id}`;
    if (!Object.hasOwn(step, 'memory') || step.memory === undefined) { missing.push(at); continue; }
    if (step.memory === null) { silent.push(step.id); continue; }
    assert.ok(step.memory.length <= MEMORY_MAX, at);
    assert.deepEqual(commands(step.memory), [], at);
    assert.notEqual(step.memory, step.text.both, at);
  }
  assert.deepEqual(missing, []);
  assert.deepEqual([...new Set(silent)].sort(), ['frei', 'gabe', 'nacht', 'probe']);
  // Gegenprobe: Die Aufträge selbst erkennt die Prüfung als Aufforderung
  const orders = Object.values(STORY_CHAPTERS).flatMap((c) => c.steps.filter((s) => s.next && commands(s.text.both).length));
  assert.ok(orders.length > 20, `${orders.length} Aufträge`);
});

test('G18: validateChapter prüft memory', () => {
  const places = [...placesOf(), { origin: [0, 0, 0], place: altwaldPlace }];
  const chapter = plain(STORY_CHAPTERS.altwald);
  const why = (memory) => { chapter.steps[1].memory = memory; try { validateChapter(chapter, { blocks, validatePlace, places }); return 'ok'; } catch (err) { return `${err.field} ${err.reason}`; } };
  assert.equal(why('Ihr wart im Wald.'), 'ok');
  assert.equal(why(null), 'ok');
  assert.equal(why('x'.repeat(MEMORY_MAX)), 'ok');
  assert.equal(why('x'.repeat(MEMORY_MAX + 1)), 'steps[1].memory text_too_long');
  assert.equal(why(' '), 'steps[1].memory bad_text');
  assert.equal(why(3), 'steps[1].memory bad_text');
  delete chapter.steps[1].memory;
  assert.equal(validateChapter(chapter, { blocks, validatePlace, places }), chapter);
});

test('G18: Der Verlauf zeigt nur Erzähltes, in jedem Stand jeder Welt', () => {
  const texts = (records) => journalHistory(STORY_CHAPTERS, records).flatMap((c) => c.steps.map((s) => [`${c.id}/${s.id}`, s.text]));
  const check = (records, name) => { for (const [at, text] of texts(records)) assert.deepEqual(commands(text), [], `${name} ${at}: ${text}`); };
  for (const [id, chapter] of Object.entries(STORY_CHAPTERS)) for (const step of chapter.steps) check({ story: atStep(id, step.id) }, `${id}/${step.id}`);
  for (const name of ['tal-frueh-1.1', 'tal-mitte-1.1', 'tal-weit-1.1', 'glimmertal-vollversion-1.0']) check(saved(name).records, name);
  // mitten im Altwald, nach der Gabe: erzählt bis zum Wächter; am Ende steht der Abschluss
  assert.deepEqual(texts({ story: atStep('altwald', 'heimkehr') }).map(([at]) => at).filter((at) => at.startsWith('altwald')),
    ['auftakt', 'start', 'bruecke', 'schrein', 'waechter'].map((s) => `altwald/${s}`));
  const done = texts({ story: atStep('spiegelsee', 'auftakt') });
  assert.deepEqual(done.at(-1), ['altwald/frei', STORY_CHAPTERS.altwald.steps.at(-1).text.both]);
  assert.deepEqual(done.find(([at]) => at === 'prolog/bruchlandung')[1], 'Euer Ballon stürzte bei Weidenhang ab. Hedda erzählte vom Leuchtbaum, dessen Licht seit Jahren schwächer wird.');
  // ohne Angabe gilt der Text des Schritts
  const old = { alt: { id: 'alt', name: 'Alt', steps: [{ id: 'eins', title: 'Eins', text: { both: 'Damals.' }, next: 'zwei' }, { id: 'zwei', title: 'Zwei', text: { both: 'Ende.' }, next: null }] } };
  assert.deepEqual(journalHistory(old, { story: { alt: { step: 'zwei', done: ['eins'] } } })[0].steps.map((s) => s.text), ['Damals.', 'Ende.']);
});
