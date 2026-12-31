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
