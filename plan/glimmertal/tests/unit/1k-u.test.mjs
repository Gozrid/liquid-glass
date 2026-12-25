// 1K-U · Bedienung der Hofprobe — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/1k-u.test.mjs
// Vertrag: technik.md 10.5. Wie 1u.test.mjs ersetzt ein Lade-Haken core/util.js und os/kit.js durch kleine Ersatzmodule, damit
// ui/input.js und ui/hud.js ohne DOM laden. Geprüft: Tastenbelegung und PLAY_ACTIONS, neue Meldungen, Bedienung neben dem
// Schritt (stepControl) für alle views der Prüfdaten, Plätze mit Gegenständen (slotDef) und die Leistenhilfen mit Saat.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { APPS, mod } from '../lib.mjs';
import { hofprobe } from '../fixtures/index.mjs';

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

const input = await import(mod('glimmer/ui/input.js'));
const hud = await import(mod('glimmer/ui/hud.js'));
const { createBlocks } = await import(mod('glimmer/content/blocks.js'));
const { ITEMS, itemDef } = await import(mod('glimmer/content/items.js'));
const SEED = 'item.seed.carrot';

test('Herkunft: hud.js holt Gegenstände aus content/items.js, keine Benutzerpfade', () => {
  const src = fs.readFileSync(path.join(APPS, 'glimmer/ui/hud.js'), 'utf8');
  assert.match(src, /^import \{ itemDef \} from '\.\.\/content\/items\.js';$/m);
  for (const rel of ['ui/input.js', 'ui/hud.js']) {
    const text = fs.readFileSync(path.join(APPS, 'glimmer', rel), 'utf8');
    assert.doesNotMatch(text, /plan\/|\/Users\//, `${rel}: kein Verweis auf plan/ oder ein Benutzerverzeichnis`);
    assert.match(text.split('\n').slice(0, 2).join(' '), /Vertrag: technik\.md .*10\.5/, `${rel}: Kopf nennt 10.5`);
  }
});

test('Tasten: Q Benutzen, T Faden nach Lage, an PLAY_ACTIONS angehängt, ohne Überschneidung', () => {
  const { KEYS, PLAY_ACTIONS } = input;
  assert.equal(KEYS.use, 'KeyQ');
  assert.equal(KEYS.thread, 'KeyT');
  assert.deepEqual(PLAY_ACTIONS, ['gesture', 'inventory', 'photo', 'suggest', 'accept', 'use', 'thread', 'craft']);
  assert.ok(Object.isFrozen(PLAY_ACTIONS));
  const others = [...Object.keys(KEYS.move), KEYS.jump, KEYS.camera, KEYS.menu, 'KeyB', 'ShiftLeft', 'Tab', 'KeyZ', 'KeyY',
    ...PLAY_ACTIONS.slice(0, 5).map((a) => KEYS[a])];
  for (const a of ['use', 'thread', 'craft']) assert.ok(!others.includes(KEYS[a]), `${a}: ${KEYS[a]} ist schon belegt`);
  assert.equal(new Set(PLAY_ACTIONS.map((a) => KEYS[a])).size, PLAY_ACTIONS.length, 'jede Taste genau einmal');
  for (const a of PLAY_ACTIONS) assert.match(KEYS[a], /^Key[A-Z]$/, `${a}: Taste nach Lage (KeyboardEvent.code)`);
});

test('Meldungen: locked, no_sight, not_lit, own_thread, not_tillable, not_soil als ein Satz, der sagt, was zu tun ist', () => {
  const codes = ['locked', 'no_sight', 'not_lit', 'own_thread', 'not_tillable', 'not_soil'];
  const texts = codes.map((c) => hud.reasonText(c));
  for (const [i, c] of codes.entries()) {
    const t = texts[i];
    assert.ok(hud.REASONS[c], `${c}: in REASONS`);
    assert.notEqual(t, c);
    assert.match(t, /^[A-ZÄÖÜ][^.!?]*[.!]$/, `${c}: genau ein Satz („${t}“)`);
    assert.ok(t.length <= 64, `${c}: passt in eine Zeile der Meldung (${t.length} Zeichen)`);
    assert.doesNotMatch(t, /\b(Q|T|Taste)\b/, `${c}: ohne Tastennamen (gilt für Computer und Touch)`);
  }
  assert.equal(new Set(texts).size, codes.length, 'unterscheidbar');
  assert.equal(hud.reasonText('out_of_reach'), 'Zu weit weg.', 'bisherige Meldungen bleiben');
  assert.equal(hud.reasonText('no_ghost'), 'Hier ist kein Vorschlag.');
  assert.equal(hud.reasonText('etwas_neues'), 'etwas_neues');
});

test('Schritt: Bedienung je Rolle für alle views der Prüfdaten, Abschluss ohne, view.control hat Vorrang', () => {
  const { views } = hofprobe();
  assert.equal(views.length, 4);
  const want = { 'faden:': 'both', 'holen:light': 'thread', 'holen:fetch': 'use', 'frei:': null };
  for (const v of views) assert.equal(hud.stepControl(v), want[`${v.id}:${v.role ?? ''}`], `${v.id}/${v.role}`);
  assert.equal(hud.stepControl(null), null);
  assert.equal(hud.stepControl({ ...views[0], control: 'thread' }), 'thread');
  assert.equal(hud.stepControl({ ...views[2], control: 'use' }), 'use');
  assert.equal(hud.stepControl({ ...views[1], control: null }), null, 'control: null = keine Bedienung');
  assert.equal(hud.stepControl({ ...views[1], control: 'quatsch' }), null);
  assert.equal(hud.stepControl({ ...views[3], control: 'use' }), null, 'Abschluss zeigt keine Bedienung');
  assert.equal(hud.STEP_FADE, 12000);
});

test('Plätze: slotDef unterscheidet Block und Gegenstand, Name und Farbe aus der Tabelle bzw. itemDef', () => {
  const blocks = createBlocks();
  assert.equal(ITEMS[0].id, SEED);
  assert.deepEqual(hud.slotDef(blocks, SEED), { id: SEED, name: itemDef(SEED).name, color: itemDef(SEED).color, kind: 'item' });
  assert.equal(hud.slotDef(blocks, SEED).name, 'Möhrensaat');
  const grass = blocks.list[blocks.index['block.grass']];
  assert.deepEqual(hud.slotDef(blocks, 'block.grass'), { id: 'block.grass', name: grass.name, color: grass.color, kind: 'block' });
  assert.equal(hud.slotDef(blocks, 'block.seeds').kind, 'block', 'das Bündel ist ein Block, die Saat ein Gegenstand');
  for (const bad of ['block.air', 'item.gibt.es.nicht', '', null, 7]) assert.equal(hud.slotDef(blocks, bad), null, String(bad));
  assert.equal(hud.slotDef(null, SEED).kind, 'item', 'Gegenstände auch ohne Blocktabelle');
});

test('Leiste: fullBar, placeOnBar, swapBar, clearBar mit Saat', () => {
  const { index } = createBlocks();
  const items = { [SEED]: 3, 'block.lantern': 4, 'block.grass': 12, 'block.plank': 48 };
  assert.deepEqual(hud.fullBar({ items }, index), ['block.grass', 'block.plank', 'block.lantern', SEED, null, null, null, null, null],
    'ohne bar: Blöcke in Tabellenfolge, Gegenstände danach');
  const bar = [SEED, 'block.grass', null, null, null, null, null, null, null];
  assert.deepEqual(hud.fullBar({ items, bar }, index), bar, 'gültige bar mit Saat bleibt');
  assert.deepEqual(hud.fullBar({ items, bar: [SEED, SEED, ...bar.slice(2)] }, index)[3], SEED, 'doppelte Saat: ungültig, Tabellenfolge');
  const b1 = hud.placeOnBar(bar, SEED, 4);
  assert.deepEqual(b1, [null, 'block.grass', null, null, SEED, null, null, null, null], 'Saat wandert');
  assert.deepEqual(hud.swapBar(b1, 4, 1), [null, SEED, null, null, 'block.grass', null, null, null, null]);
  assert.deepEqual(hud.clearBar(b1, 4), [null, 'block.grass', null, null, null, null, null, null, null]);
  assert.deepEqual(hud.placeOnBar(Array(9).fill(null), SEED, 8)[8], SEED);
});
