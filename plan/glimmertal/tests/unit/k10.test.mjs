// k10.test.mjs — Korrekturen B17, B9, B4, B10: Texte je Gerät, Auslöser „Herstellen“, Hinweise und die Seite „Steuerung“ (rein).
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { mod } from '../lib.mjs';

const js = (src) => `data:text/javascript,${encodeURIComponent(src)}`;
const STUBS = {
  '/assets/js/core/util.js': js(`export const h = () => { throw new Error('kein DOM'); };
    export const coarse = { matches: false, addEventListener() {} };`),
  '/assets/js/os/kit.js': js('export const style = () => {};'),
};
registerHooks({
  resolve(specifier, context, next) {
    const out = next(specifier, context);
    for (const [end, url] of Object.entries(STUBS)) if (out.url.endsWith(end)) return { url, format: 'module', shortCircuit: true };
    return out;
  },
});
const hud = await import(mod('glimmer/ui/hud.js'));
const { KEYS, LABELS, PLAY_ACTIONS } = await import(mod('glimmer/ui/input.js'));

test('B17 · controlText nennt am Computer Tasten, bei Touch Flächen', () => {
  assert.equal(hud.controlText('thread', false), 'Taste T');
  assert.equal(hud.controlText('thread', true), 'Fläche „Faden“');
  assert.equal(hud.controlText('use', false), 'Taste Q');
  assert.equal(hud.controlText('use', true), 'Fläche „Benutzen“');
  assert.equal(hud.controlText('break', false), 'Linksklick');
  assert.equal(hud.controlText('place', true), 'Fläche „Setzen“');
  assert.equal(hud.controlText('jump', false), 'Leertaste');
  assert.equal(hud.controlText('menu', false), 'Taste Esc');
  assert.equal(hud.controlText('camera', true), 'Fläche „Kamera“', 'so steht es auf der Fläche');
  assert.equal(hud.controlText('photo', true), '', 'ohne Fläche kein Text');
  assert.equal(hud.controlText('slot', false), '');
  for (const act of Object.keys(LABELS)) assert.doesNotMatch(hud.controlText(act, true), /Taste|Esc|klick/, act);
});

test('B17 · touchOn fragt die Spielfläche, zu der ein Element gehört', () => {
  const surface = (touch) => ({ querySelector: (sel) => (sel === ':scope > .glim-touch' && touch ? {} : null) });
  assert.equal(hud.touchOn({ closest: () => surface(true) }), true);
  assert.equal(hud.touchOn({ closest: () => surface(false) }), false);
  assert.equal(hud.touchOn({ closest: () => null }), false);
  assert.equal(hud.touchOn(null), false);
});

test('B9 · „Von Hand herstellen“ liegt auf C, einer freien Taste, und hat keine eigene Touch-Fläche', () => {
  assert.equal(KEYS.craft, 'KeyC');
  assert.ok(PLAY_ACTIONS.includes('craft'), 'über off abschaltbar');
  const single = Object.values(KEYS).filter((v) => typeof v === 'string' && /^Key/.test(v));
  assert.equal(new Set(single).size, single.length, 'jede Taste einmal');
  assert.ok(!Object.hasOwn(KEYS.move, KEYS.craft));
  assert.equal(LABELS.craft, undefined);
});

const C = await import(mod('glimmer/ui/controls.js'));
/** Lehrer mit Mitschrift: run(s) lässt Zeit in Bildern vergehen */
function teach(opt = {}) {
  const log = { shown: null, saved: null };
  const t = C.createTeacher({ save: (s) => { log.saved = s; }, show: (x) => { log.shown = x; }, ...opt });
  const run = (s, env = {}) => { for (let i = 0; i < Math.round(s * 20); i++) t.frame(0.05, { visible: true, touch: false, ...env }); return log.shown?.id ?? null; };
  return { t, log, run };
}
const ORDER = ['laufen', 'springen', 'bauen', 'benutzen', 'inventar', 'tagebuch'];

test('B4 · die Seite „Steuerung“ nennt jede Taste aus KEYS und je Gerät einen Text', () => {
  const page = C.ROWS.map((r) => r.key).join(' | ');
  const said = { ArrowUp: /Pfeiltasten/, ArrowDown: /Pfeiltasten/, ArrowLeft: /Pfeiltasten/, ArrowRight: /Pfeiltasten/, Space: /Leertaste/, Escape: /\bEsc\b/ };
  for (const [act, codes] of Object.entries(KEYS)) {
    const list = typeof codes === 'string' ? [codes] : Array.isArray(codes) ? codes : Object.keys(codes);
    const rows = C.ROWS.filter((r) => r.acts.includes(act));
    assert.equal(rows.length, 1, `eine Zeile für ${act}`);
    for (const code of list.filter((c) => typeof c === 'string')) {
      const want = said[code] ?? (/^Key/.test(code) ? new RegExp(`\\b${code.slice(3)}\\b`) : /^Digit/.test(code) ? /1 bis 9/ : null);
      assert.ok(want, `unbekannte Taste ${code}`);
      assert.match(rows[0].key, want, `${act}: ${code}`);
    }
  }
  assert.match(page, /1 bis 9/);
  for (const r of C.ROWS) assert.ok(r.name && r.key && r.touch, r.name);
  for (const x of [...C.TEACH, C.TEACH_END, ...Object.values(C.NEWS), ...C.ROWS]) assert.doesNotMatch(x.touch, /Taste|\bEsc\b|klick/i, x.touch);
});

test('B4 · sechs Hinweise der Reihe nach: getan heißt weiter nach einer Sekunde', () => {
  const { t, log, run } = teach();
  for (const id of ORDER) {
    assert.equal(run(0.2), id);
    t.did(id);
    assert.equal(run(0.5), id);
    assert.equal(log.shown.done, true);
    run(0.7);
  }
  assert.equal(run(0.2), 'schluss');
  assert.equal(run(7), 'schluss');
  assert.equal(run(1.2), null);
  assert.equal(log.saved.step, 7);
  assert.equal(teach({ saved: log.saved }).run(60), null, 'nach dem Neuladen kommt nichts wieder');
});

test('B4 · ohne die Handlung geht es nach 45 Sekunden weiter, verdeckt steht die Zeit', () => {
  const { run, log } = teach();
  assert.equal(run(44), 'laufen');
  assert.equal(run(60, { visible: false }), null);
  assert.equal(run(0.5), 'laufen');
  assert.equal(run(1), 'springen');
  assert.equal(log.saved.step, 1);
  assert.equal(teach({ saved: log.saved }).run(1), 'springen', 'der Stand überlebt das Neuladen');
});

test('B4 · laufen heißt 3 Blöcke Weg und 30 Grad Blick, ein Ortswechsel zählt nicht', () => {
  const { t, run } = teach();
  run(0.2);
  t.me([0, 0, 0], 0); t.me([40, 0, 0], 0);
  for (let i = 1; i <= 29; i++) t.me([40 + i / 10, 0, 0], 0);
  t.me([42.9, 0, 0], 0.6);
  run(1.5);
  assert.equal(run(0.1), 'laufen');
  t.me([43.2, 0, 0], 0.6);
  run(1.2);
  assert.equal(run(0.1), 'springen');
});

test('B4 · schon Getanes wird übersprungen, ohne Tagebuch entfällt sein Hinweis, „Hinweise aus“ gilt für immer', () => {
  const a = teach({ without: ['tagebuch'] });
  a.t.did('springen'); a.t.did('bauen'); a.t.did('benutzen'); a.t.did('inventar');
  a.run(0.2); a.t.did('laufen');
  a.run(1.5);
  assert.equal(a.run(0.1), 'schluss');
  const b = teach();
  b.run(1); b.t.stop();
  assert.equal(b.log.shown, null);
  b.t.news('thread');
  assert.equal(b.run(5), null);
  assert.equal(teach({ saved: b.log.saved }).run(5), null);
});

test('B4 · Neues kommt einmal je Gerät, 12 Sekunden, vor der Reihe und mit dem Namen der anderen', () => {
  const { t, log, run } = teach();
  run(1);
  t.news('ghost', 'Mira'); t.news('ghost', 'Mira'); t.news('thread');
  assert.equal(run(5, { visible: false }), null, 'wartet verdeckt');
  assert.equal(run(1), 'ghost');
  assert.equal(log.shown.text, 'Mira schlägt dir etwas zum Bauen vor. **R** nimmt es an.');
  assert.equal(run(10.5), 'ghost');
  assert.equal(run(1), 'thread');
  assert.equal(run(12), 'laufen');
  assert.deepEqual(log.saved.seen, ['ghost', 'thread']);
  t.news('thread');
  assert.equal(run(1), 'laufen');
});

test('B4 · ein fremder oder kaputter Stand im Speicher stört nicht', () => {
  for (const saved of [null, 3, 'x', { step: -4 }, { step: 1.5, seen: 'nein' }, { seen: ['quatsch'] }]) {
    const { t, run } = teach({ saved });
    assert.equal(run(0.1), 'laufen');
    assert.deepEqual(t.state().seen, []);
  }
});
