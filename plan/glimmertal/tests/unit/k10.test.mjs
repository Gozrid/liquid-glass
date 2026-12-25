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
