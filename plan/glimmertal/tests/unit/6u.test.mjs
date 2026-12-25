// 6U · Bedienung für Freies Formen und Abspann: reine Hilfen aus ui/hud.js, ui/journal.js und ui/credits.js.
// blueprintCells und blueprintNeed liefert 6S in sim/building.js. Bis zur Zusammenführung nimmt die Prüfung einen Ersatz mit
// derselben Signatur und Drehsinn (Stand 6S-Commit 67368a0) und reicht ihn als Parameter herein.
import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
import { mod } from '../lib.mjs';

const source = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
const stubs = {
  '/assets/js/core/util.js': source("export const h = () => { throw new Error('kein DOM'); }; export const coarse = { matches: false, addEventListener() {} }; export const reducedMotion = { matches: false };"),
  '/assets/js/os/kit.js': source('export const style = () => {};'),
};
const hook = registerHooks({ resolve(specifier, context, next) {
  const result = next(specifier, context);
  for (const [file, url] of Object.entries(stubs)) {
    if (result.url.endsWith(file)) return { url, format: 'module', shortCircuit: true };
  }
  return result;
} });
const hud = await import(mod('glimmer/ui/hud.js'));
const journal = await import(mod('glimmer/ui/journal.js'));
const credits = await import(mod('glimmer/ui/credits.js'));
hook.deregister();
const { STORY_CHAPTERS } = await import(mod('glimmer/content/catalog.js'));
const { PEOPLE } = await import(mod('glimmer/content/people/index.js'));
const { LOOKS, DEFAULT_LOOKS } = await import(mod('glimmer/content/looks.js'));

// ---------- Ersatz für sim/building.js (6S) ----------
const byOffset = (a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0];
function blueprintCells(bp, { turn = 0, mirror = null } = {}) {
  if (!bp || !Array.isArray(bp.size) || !Array.isArray(bp.cells)) throw new TypeError('Blaupause');
  if (![0, 1, 2, 3].includes(turn)) throw new RangeError('turn');
  if (![null, 'x', 'z'].includes(mirror)) throw new RangeError('mirror');
  const [w, h, d] = bp.size;
  const cells = bp.cells.map(([dx, dy, dz, id]) => {
    let x = mirror === 'x' ? w - 1 - dx : dx;
    let z = mirror === 'z' ? d - 1 - dz : dz;
    let width = w, depth = d;
    for (let i = 0; i < turn; i++) { [x, z] = [z, width - 1 - x]; [width, depth] = [depth, width]; }
    return [x, dy, z, id];
  }).sort(byOffset);
  return { size: turn % 2 ? [d, h, w] : [w, h, d], cells };
}
function blueprintNeed(bp) {
  const n = {};
  for (const c of bp?.cells ?? []) n[c[3]] = (n[c[3]] ?? 0) + 1;
  return Object.fromEntries(Object.keys(n).sort().map((k) => [k, n[k]]));
}
const helpers = { blueprintCells, blueprintNeed };

// Ein kleines Haus 3 × 2 × 2: Planken unten, ein Dachziegel oben an der Ecke [2, 1, 1]
const house = { id: 'bp7', name: 'Häuschen', size: [3, 2, 2], by: 'a', tick: 70, cells: [
  [0, 0, 0, 'block.plank'], [1, 0, 0, 'block.plank'], [2, 0, 0, 'block.plank'], [0, 0, 1, 'block.plank'], [2, 0, 1, 'block.plank'],
  [2, 1, 1, 'block.roof'],
].sort(byOffset) };
const shed = { id: 'bp3', name: 'Schuppen', size: [1, 1, 1], by: 'b', tick: 30, cells: [[0, 0, 0, 'block.stone']] };
const prints = { bp7: house, bp3: shed };

test('Hand der Gabe: Ecken markieren, Vorlage wählen, drehen und spiegeln', () => {
  const { freeformNext: next, freeformHand } = hud;
  assert.deepEqual(freeformHand(null), { mode: 'copy', corners: [] });
  let hand = next(null, { type: 'corner', pos: [1, 2, 3] });
  hand = next(hand, { type: 'corner', pos: [4, 2, 5] });
  assert.deepEqual(hand, { mode: 'copy', corners: [[1, 2, 3], [4, 2, 5]] });
  assert.deepEqual(next(hand, { type: 'corner', pos: [9, 9, 9] }), { mode: 'copy', corners: [[9, 9, 9]] }, 'die dritte Ecke beginnt neu');
  assert.deepEqual(next(hand, { type: 'corner', pos: [1.5, 2, 3] }), hand, 'keine Zelle');
  assert.deepEqual(next(hand, { type: 'result', kind: 'blueprint.copy', accepted: false }), hand);
  assert.deepEqual(next(hand, { type: 'result', kind: 'blueprint.copy', accepted: true }), { mode: 'copy', corners: [] });
  hand = next(hand, { type: 'pick', id: 'bp7' });
  assert.deepEqual(hand, { mode: 'place', id: 'bp7', turn: 0, mirror: null });
  hand = next(next(next(next(hand, { type: 'turn' }), { type: 'turn' }), { type: 'turn' }), { type: 'turn' });
  assert.equal(hand.turn, 0, 'vier Vierteldrehungen');
  assert.equal(next(hand, { type: 'turn', by: -1 }).turn, 3);
  hand = next(hand, { type: 'mirror' });
  assert.equal(hand.mirror, 'x');
  assert.equal(next(hand, { type: 'mirror' }).mirror, 'z');
  assert.equal(next(next(hand, { type: 'mirror' }), { type: 'mirror' }).mirror, null);
  assert.equal(next(hand, { type: 'mirror', axis: 'x' }).mirror, null, 'gleiche Achse schaltet aus');
  assert.equal(next(hand, { type: 'mirror', axis: 'z' }).mirror, 'z');
  hand = next(next(hand, { type: 'turn' }), { type: 'pick', id: 'bp7' });
  assert.deepEqual(hand, { mode: 'place', id: 'bp7', turn: 1, mirror: 'x' }, 'dieselbe Vorlage behält die Umformung');
  assert.deepEqual(next(hand, { type: 'pick', id: 'bp3' }), { mode: 'place', id: 'bp3', turn: 0, mirror: null });
  assert.deepEqual(next(hand, { type: 'hold' }), hand);
  assert.deepEqual(next(hand, { type: 'sync', blueprints: { bp3: shed } }), { mode: 'copy', corners: [] }, 'fremd gelöschte Vorlage');
  assert.deepEqual(next(hand, { type: 'sync', blueprints: prints }), hand);
  assert.deepEqual(next(hand, { type: 'result', kind: 'blueprint.remove', payload: { id: 'bp7' }, accepted: true }), { mode: 'copy', corners: [] });
  assert.deepEqual(next(hand, { type: 'result', kind: 'blueprint.remove', payload: { id: 'bp3' }, accepted: true }), hand);
  assert.deepEqual(next(hand, { type: 'corner', pos: [0, 0, 0] }), { mode: 'copy', corners: [[0, 0, 0]] });
});

test('Kopie: Vorabprüfung, Name und Nutzdaten', () => {
  const corners = (a, b) => ({ mode: 'copy', corners: [a, b] });
  assert.equal(hud.copyCheck({ hand: { mode: 'copy', corners: [[0, 0, 0]] } }).reason, 'corners');
  const ok = hud.copyCheck({ hand: corners([5, 20, 5], [1, 18, 2]), blueprints: prints });
  assert.deepEqual([ok.ok, ok.size, ok.from, ok.to], [true, [5, 3, 4], [5, 20, 5], [1, 18, 2]]);
  assert.equal(hud.copyCheck({ hand: corners([0, 0, 0], [16, 0, 0]) }).reason, 'edge');
  assert.equal(hud.copyCheck({ hand: corners([0, 0, 0], [15, 15, 15]) }).ok, true, 'Kante 16 ist erlaubt');
  const twelve = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`bp${i}`, { ...shed, id: `bp${i}` }]));
  assert.equal(hud.copyCheck({ hand: corners([0, 0, 0], [1, 1, 1]), blueprints: twelve }).reason, 'full');
  const solid = (x, y, z) => (y < 1 ? 'block.stone' : y < 2 && x === 0 ? 'block.chest' : 'block.air');
  const counted = hud.copyCheck({ hand: corners([0, 0, 0], [3, 3, 3]), getBlock: solid, skips: new Set(['block.chest']) });
  assert.deepEqual([counted.ok, counted.blocks], [true, 16], 'Truhe und Luft zählen nicht');
  assert.equal(hud.copyCheck({ hand: corners([0, 5, 0], [3, 7, 3]), getBlock: solid }).reason, 'empty');
  assert.equal(hud.copyCheck({ hand: corners([0, 0, 0], [15, 15, 15]), getBlock: () => 'block.stone' }).reason, 'too_many', '4096 > 2048');
  assert.equal(hud.copyCheck({ hand: corners([0, 0, 0], [15, 7, 15]), getBlock: () => 'block.stone' }).ok, true, 'genau 2048');
  assert.equal(hud.cleanName('  Gartenhaus  '), 'Gartenhaus');
  assert.equal(hud.cleanName('   '), null);
  assert.equal(hud.cleanName('x'.repeat(25)), null);
  assert.equal(hud.cleanName('Zeile\nzwei'), null);
  assert.deepEqual(hud.copyPayload(corners([5, 20, 5], [1, 18, 2]), ' Brunnen '), { from: [5, 20, 5], to: [1, 18, 2], name: 'Brunnen' });
  assert.equal(hud.copyPayload(corners([5, 20, 5], [1, 18, 2]), ''), null);
  assert.equal(hud.blueprintName(prints), 'Bauwerk 3');
  assert.equal(hud.blueprintName({ a: { name: 'Bauwerk 2' } }), 'Bauwerk 3');
  for (const reason of ['corners', 'full', 'edge', 'empty', 'too_many']) assert.ok(hud.COPY_PROBLEMS[reason]);
});

test('Setzen: Vorschau und Nutzdaten stimmen für jede Drehung und Spiegelung überein', () => {
  const aim = { hit: [10, 19, 10], adjacent: [10, 20, 10] };
  for (const turn of [0, 1, 2, 3]) {
    for (const mirror of [null, 'x', 'z']) {
      const hand = { mode: 'place', id: 'bp7', turn, mirror };
      const payload = hud.placePayload(hand, aim.adjacent);
      assert.deepEqual(payload, { id: 'bp7', origin: [10, 20, 10], turn, mirror });
      const marks = hud.freeformMarks({ hand, blueprints: prints, aim, blueprintCells });
      const expected = blueprintCells(house, { turn: payload.turn, mirror: payload.mirror }).cells
        .map(([x, y, z, id]) => ({ pos: [payload.origin[0] + x, payload.origin[1] + y, payload.origin[2] + z], kind: 'ghost', blockId: id, mine: true, preview: true }));
      assert.deepEqual(marks, expected, `turn ${turn}, mirror ${mirror}`);
    }
  }
  // Die Dachzelle [2,1,1] wandert mit: eine Vierteldrehung → [1,1,0] (Breite und Tiefe tauschen)
  const roof = (hand) => hud.freeformMarks({ hand, blueprints: prints, aim, blueprintCells }).find((m) => m.blockId === 'block.roof').pos;
  assert.deepEqual(roof({ mode: 'place', id: 'bp7', turn: 0, mirror: null }), [12, 21, 11]);
  assert.deepEqual(roof({ mode: 'place', id: 'bp7', turn: 1, mirror: null }), [11, 21, 10]);
  assert.deepEqual(roof({ mode: 'place', id: 'bp7', turn: 0, mirror: 'x' }), [10, 21, 11]);
  assert.deepEqual(roof({ mode: 'place', id: 'bp7', turn: 0, mirror: 'z' }), [12, 21, 10]);
  assert.deepEqual(hud.freeformMarks({ hand: { mode: 'place', id: 'bp7' }, blueprints: prints, aim: null, blueprintCells }), [], 'ohne Ziel keine Vorschau');
  assert.deepEqual(hud.freeformMarks({ hand: { mode: 'place', id: 'weg' }, blueprints: prints, aim, blueprintCells }), []);
  assert.deepEqual(hud.freeformMarks({ hand: { mode: 'place', id: 'bp7' }, blueprints: prints, aim }), [], 'ohne Hilfe keine Vorschau');
  assert.equal(hud.placePayload({ mode: 'copy', corners: [] }, [0, 0, 0]), null);
});

test('Große Vorlagen: Vorschau zeigt höchstens PREVIEW_MAX Zellen und die Ecken des Bauplatzes', () => {
  const cells = [];
  for (let y = 0; y < 8; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) cells.push([x, y, z, 'block.stone']);
  const big = { id: 'bp9', name: 'Block', size: [16, 8, 16], cells, by: 'a', tick: 1 };
  const marks = hud.freeformMarks({ hand: { mode: 'place', id: 'bp9', turn: 1, mirror: null }, blueprints: { bp9: big }, aim: { adjacent: [0, 10, 0] }, blueprintCells });
  const ghosts = marks.filter((m) => m.kind === 'ghost');
  const corners = marks.filter((m) => m.kind === 'adjacent');
  assert.equal(ghosts.length, hud.PREVIEW_MAX);
  assert.equal(corners.length, 8);
  assert.ok(corners.some((m) => m.pos.join() === '15,17,15'));
  assert.ok(ghosts.every((m) => m.pos[0] >= 0 && m.pos[0] < 16 && m.pos[1] >= 10 && m.pos[1] < 18));
  const t0 = performance.now();
  for (let i = 0; i < 60; i++) hud.freeformMarks({ hand: { mode: 'place', id: 'bp9', turn: 1, mirror: null }, blueprints: { bp9: big }, aim: { adjacent: [i, 10, 0] }, blueprintCells });
  assert.ok((performance.now() - t0) / 60 < 4, 'je Bild unter 4 ms dank Zwischenspeicher');
});

test('Kopieren zeigt die Ecken und den Quader zur anvisierten Zelle', () => {
  const one = hud.freeformMarks({ hand: { mode: 'copy', corners: [[0, 0, 0]] }, aim: { hit: [2, 1, 3] } });
  assert.deepEqual(one[0], { pos: [0, 0, 0], kind: 'hit' });
  assert.equal(one.filter((m) => m.kind === 'adjacent').length, 7);
  assert.deepEqual(hud.freeformMarks({ hand: { mode: 'copy', corners: [] }, aim: { hit: [2, 1, 3] } }), []);
  const two = hud.freeformMarks({ hand: { mode: 'copy', corners: [[0, 0, 0], [0, 0, 0]] } });
  assert.deepEqual(two, [{ pos: [0, 0, 0], kind: 'hit' }, { pos: [0, 0, 0], kind: 'hit' }]);
});

test('Bedarf gegen Bestand und Anzeige der Gabe', () => {
  const inv = { items: { 'block.plank': 3, 'block.stone': 9 } };
  const rows = hud.blueprintRows(prints, inv, blueprintNeed);
  assert.deepEqual(rows.map((r) => r.id), ['bp3', 'bp7'], 'älteste zuerst');
  assert.deepEqual(rows[1].need, [{ id: 'block.plank', need: 5, have: 3, missing: 2 }, { id: 'block.roof', need: 1, have: 0, missing: 1 }]);
  assert.deepEqual([rows[0].ready, rows[1].ready, rows[1].blocks, rows[1].size], [true, false, 6, [3, 2, 2]]);
  assert.deepEqual(hud.needRows(house, inv), hud.needRows(house, inv, blueprintNeed), 'ohne Hilfe zählt die Bedienung selbst');
  const place = hud.freeformView({ hand: { mode: 'place', id: 'bp7', turn: 1, mirror: 'z' }, blueprints: prints, inventory: inv, helpers });
  assert.deepEqual(place, { mode: 'place', id: 'bp7', name: 'Häuschen', size: [2, 2, 3], turn: 1, mirror: 'z', blocks: 6,
    missing: [{ id: 'block.plank', n: 2 }, { id: 'block.roof', n: 1 }], ready: false, text: 'Häuschen · 2 × 2 × 3 · 90° gedreht · an Z gespiegelt' });
  assert.equal(hud.freeformView({ hand: { mode: 'copy', corners: [] }, blueprints: prints }).text, 'Kopieren · erste Ecke setzen');
  const first = hud.freeformView({ hand: { mode: 'copy', corners: [[0, 0, 0]] }, aim: { hit: [20, 0, 0] } });
  assert.deepEqual([first.corners, first.size, first.problem], [1, [21, 1, 1], 'edge']);
  const both = hud.freeformView({ hand: { mode: 'copy', corners: [[0, 0, 0], [2, 1, 3]] }, blueprints: prints });
  assert.deepEqual([both.corners, both.size, both.problem, both.text], [2, [3, 2, 4], null, 'Kopieren · 3 × 2 × 4 · Namen im Tagebuch vergeben']);
  assert.equal(hud.freeformView({ hand: { mode: 'place', id: 'weg' }, blueprints: prints }).mode, 'copy');
  assert.equal(hud.turnText(0, null), '');
  assert.equal(hud.sizeText([1, 2, 3]), '1 × 2 × 3');
});

test('Ablehnungen der Blaupausen haben eigene Sätze, die bisherigen bleiben', () => {
  const before = { too_many: 'Schon sehr viele Vorschläge – nimm erst welche an.', locked: 'Das geht hier noch nicht – starte die Hofprobe im Startmenü.' };
  for (const [code, text] of Object.entries(before)) assert.equal(hud.reasonText(code), text);
  for (const kind of ['blueprint.copy', 'blueprint.place', 'blueprint.remove']) {
    for (const code of ['too_many', 'full', 'locked', 'nothing_there', 'occupied', 'blocked_by_actor', 'no_material', 'out_of_reach', 'out_of_bounds', 'invalid']) {
      const text = hud.reasonText(code, kind);
      assert.ok(text && text !== code, `${kind} ${code}`);
      if (Object.hasOwn(hud.REASONS, code)) assert.notEqual(text, hud.REASONS[code], `${kind} ${code} eigener Satz`);
    }
  }
  assert.match(hud.reasonText('nothing_there', 'blueprint.copy'), /Ecken/);
  assert.match(hud.reasonText('nothing_there', 'blueprint.place'), /gibt es nicht mehr/);
  assert.equal(hud.reasonText('no_ghost', 'blueprint.place'), hud.REASONS.no_ghost);
  assert.equal(hud.reasonText('unbekannt', 'blueprint.place'), 'unbekannt');
});

// ---------- Abspann ----------
const finale = { id: 'finale', name: 'Über den Wolken', format: 2, steps: [
  { id: 'start', title: 'Der Ballon', text: { both: 'Am Ballonplatz wartet der Korb.' }, next: 'abspann' },
  { id: 'abspann', title: 'Abspann', text: { both: 'Schaut gemeinsam zurück.' }, next: 'frei' },
  { id: 'frei', title: 'Das Tal leuchtet', text: { both: 'Das Tal leuchtet wieder.' }, next: null },
] };
const folgejahr = { id: 'folgejahr', name: 'Ein Jahr danach', format: 2, steps: [
  { id: 'start', title: 'Ein neues Jahr', text: { both: 'Das Dorf feiert euch.' }, next: 'frei' },
  { id: 'frei', title: 'Weiter so', text: { both: 'Das Leben geht weiter.' }, next: null },
] };
const chapters = { ...STORY_CHAPTERS, finale, folgejahr };
const view = (votes = {}) => ({ chapterId: 'finale', id: 'abspann', agree: 'step', votes: { step: votes } });

test('Abspann erscheint beim Schritt abspann, solange die eigene Zustimmung fehlt', () => {
  assert.equal(credits.creditsDue(view(), 'a'), true);
  assert.equal(credits.creditsDue(view({ b: true }), 'a'), true);
  assert.equal(credits.creditsDue(view({ a: true }), 'a'), false);
  assert.equal(credits.creditsDue({ ...view(), id: 'gabe' }, 'a'), false);
  assert.equal(credits.creditsDue(null, 'a'), false);
  assert.deepEqual(credits.creditsAgree(view(), 'a'), { chapterId: 'finale', stepId: 'abspann', purpose: 'step' });
  assert.equal(credits.creditsAgree(view({ a: true }), 'a'), null);
  assert.equal(journal.isCreditsStep(view()), true);
  assert.equal(journal.creditsSeen({ story: { finale: { step: 'frei', done: ['start', 'abspann'] } } }), true);
  assert.equal(journal.creditsSeen({ story: { finale: { step: 'abspann', done: ['start'] } } }), false);
});

test('Abspann nennt Stationen, beide Figuren und die zwölf Bewohner', () => {
  const records = { story: Object.fromEntries(['prolog', 'altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor', 'finale', 'folgejahr']
    .map((id) => [id, { step: 'frei', done: [] }])), look: { b: DEFAULT_LOOKS[2], a: DEFAULT_LOOKS[1] } };
  const data = credits.creditsData({ view: view({ a: true }), chapters, records, actorId: 'b', names: { a: 'Juna' } });
  assert.deepEqual(data.stations.map((s) => s.name), ['Bruchlandung', 'Das flüsternde Holz', 'Was der See vergisst', 'Herz aus Stein', 'Nebel über dem Moor', 'Über den Wolken']);
  assert.deepEqual(data.stations.map((s) => s.place), ['Hof Weidenhang', 'Altwald', 'Spiegelsee', 'Kammgebirge', 'Dämmermoor', 'Himmelsinseln']);
  assert.deepEqual(data.figures.map(({ id, name, self }) => [id, name, self]), [['b', 'Du', true], ['a', 'Juna', false]]);
  assert.equal(data.people.length, 12);
  assert.deepEqual(data.people.map((p) => p.name), PEOPLE.map((p) => p.name));
  assert.deepEqual(data.agree, { chapterId: 'finale', stepId: 'abspann', purpose: 'step' });
  const partial = credits.creditsData({ chapters, records: { story: { prolog: {}, altwald: {} } }, actorId: 'a', actors: { a: {}, b: {} } });
  assert.deepEqual(partial.stations.map((s) => s.id), ['prolog', 'altwald'], 'nur begonnene Stationen');
  assert.deepEqual(partial.figures.map((f) => f.name), ['Du', 'Die andere']);
  assert.equal(partial.agree, null);
  const slides = credits.creditsSlides(data);
  assert.deepEqual(slides.map((s) => s.key), ['title', ...data.stations.map((s) => `station-${s.id}`), 'figures', 'people', 'thanks']);
  assert.equal(slides.at(-1).title, 'Danke');
  for (const s of slides) assert.ok(s.title.length <= 40 && (s.text ?? '').length <= 140, `kurz: ${s.key}`);
});

test('Pixelbilder entstehen aus Code für jede Station und jedes Aussehen', () => {
  for (const id of ['title', 'tal', 'prolog', 'altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor', 'finale', 'unbekannt']) {
    const art = credits.stationArt(id);
    assert.deepEqual([art.width, art.height, art.rows.length], [16, 12, 12]);
    assert.ok(art.rows.every((r) => r.length === 16 && !r.includes('.')), `${id} deckt das Bild`);
    assert.ok(art.rows.join('').split('').every((c) => art.palette[c]), `${id} Farben`);
    assert.match(credits.artSvg(art, id), /^<svg viewBox="0 0 16 12"[^>]*role="img"[^>]*>(<path fill="#[0-9a-f]{6}" d="[^"]+"\/>)+<\/svg>$/);
  }
  for (const person of PEOPLE) {
    const art = credits.figureArt(person.look);
    assert.deepEqual([art.width, art.height], [10, 14]);
    assert.ok(art.rows.every((r) => r.length === 10));
    assert.ok(art.rows.join('').replace(/\./g, '').split('').every((c) => art.palette[c]), person.id);
  }
  for (const hair of LOOKS.hair) for (const top of LOOKS.top) for (const body of LOOKS.body) {
    const art = credits.figureArt({ ...DEFAULT_LOOKS[1], hair: hair.id, top: top.id, body: body.id });
    assert.equal(art.rows.length, 14);
  }
  assert.notDeepEqual(credits.figureArt(DEFAULT_LOOKS[1]).palette, credits.figureArt(DEFAULT_LOOKS[2]).palette);
});

test('Karte zeigt Himmelsinseln und Ballon, Verlauf zeigt Finale und Folgejahr', () => {
  const anchors = [
    { placeId: 'weidenhang', id: 'door', pos: [0, 20, 0] },
    { placeId: 'weidenhang', id: 'ballon', pos: [6, 20, 2] },
    // Ankernamen des gelieferten Orts (6FIN): Talkorb auf der Ballonwiese, Landekorb auf den Inseln
    { placeId: 'himmelsinseln', id: 'korb-tal', pos: [27, 20, -25] },
    { placeId: 'himmelsinseln', id: 'korb-inseln', pos: [31, 45, -40] },
    { placeId: 'himmelsinseln', id: 'herz', pos: [62, 54, -54] },
  ];
  const pins = journal.journalPins({ actors: {}, actorId: 'a', anchors, view: null });
  assert.deepEqual(pins.map(({ kind, name, pos }) => [kind, name, pos.join()]), [
    ['place', 'Hof Weidenhang', '0,20,0'], ['sky', 'Himmelsinseln', '31,45,-40'],
    ['balloon', 'Ballon · Hof Weidenhang', '6,20,2'], ['balloon', 'Ballon · Himmelsinseln', '27,20,-25'],
  ]);
  const given = journal.journalPins({ actors: {}, actorId: 'a', anchors, view: null, balloon: [{ pos: [1, 2, 3] }] });
  assert.deepEqual(given.filter((p) => p.kind === 'balloon').map((p) => [p.name, p.pos.join()]), [['Ballon', '1,2,3']]);
  const records = { story: { finale: { step: 'frei', done: ['start', 'abspann'] }, folgejahr: { step: 'frei', done: ['start', 'fest.spring'] } } };
  const history = journal.journalHistory(chapters, records);
  assert.deepEqual(history.map(({ id, complete, steps }) => [id, complete, steps.map((s) => s.id)]), [
    ['finale', true, ['start', 'abspann', 'frei']], ['folgejahr', true, ['start', 'frei']],
  ]);
});
