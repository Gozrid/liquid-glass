// P1 · Die Tore echt-*.mjs handeln nur über echte Bedienung (tests/README.md, „Echte Bedienung“). Der Prüfhaken dient allein zum Lesen.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { READABLE, TRIES, tries } from '../browser/echt.mjs';

const dir = path.join(import.meta.dirname, '../browser');
const files = fs.readdirSync(dir).filter((f) => /^echt.*\.mjs$/.test(f)).sort();
/** Hilfen anderer Tore, die den Blick stellen, die Uhr drehen, die Figur versetzen oder Aktionen ohne Eingabe auslösen. */
const HELPERS = ['look', 'lookAt', 'aimCell', 'approach', 'go', 'stride', 'walkTo', 'walkPath', 'clockTo', 'setClock', 'replaceWorld', 'useAt', 'confirmed', 'invoke',
  'journalAction', 'rightClick', 'dispatchEvent', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'TouchEvent', 'exitPointerLock', 'requestPointerLock'];
/** Kommentare weg, Texte bleiben: In ihnen stehen die Funktionen, die in der Seite laufen, nur selten, aber sie zählen mit. */
const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s;{(,])\/\/.*$/gm, '$1');

/** Verbotenes in einem Quelltext. → ['look', 'debug.request', …] */
export function forbidden(src) {
  const text = code(src), found = [];
  for (const name of HELPERS) if (new RegExp(`(?<![\\w$'"-])${name}\\b(?=\\s*[(,}]|\\s+(?:as|from)\\b)`).test(text)) found.push(name);
  for (const [, name] of text.matchAll(/(?<![\w$.])(?:d|debug)\??\.([A-Za-z_]\w*)/g)) if (!READABLE.includes(name)) found.push(`debug.${name}`);
  if (/(?<![\w$.])(?:d|debug)\.suggest\(\s*[^)\s]/.test(text)) found.push('debug.suggest(…)');
  return [...new Set(found)];
}

test('alle Dateien echt*.mjs sind da und nutzen keine verbotene Abkürzung', () => {
  for (const f of ['echt.mjs', 'echt-maus.mjs', 'echt-touch.mjs', 'echt-router.mjs']) assert.ok(files.includes(f), `${f} fehlt`);
  for (const f of files) assert.deepEqual(forbidden(fs.readFileSync(path.join(dir, f), 'utf8')), [], f);
});

test('die Suche findet jede Abkürzung', () => {
  for (const src of ['dbg(p, (d) => d.look(0, 1))', 'd.act("break")', 'dbg(p, (d) => d.request("block.set", {}))', 'd.move(1, 0)', 'd.slot(3)', 'd.setClock(9)', 'd.openInventory()', 'd.suggest(true)',
    'debug.look(1, 2)', 'd.sim.setClock(4)', "import { lookAt } from './6i-hilfen.mjs';", 'await aimCell(p, c)', 'await go(p, a)', 'stride(p, c)', 'clockTo(4)', 'replaceWorld(w)', 'await walkTo(p, a)',
    'window.dispatchEvent(new KeyboardEvent("keyup"))', "import { stride as gehe } from './6i-hilfen.mjs';"]) assert.ok(forbidden(src).length, src);
  for (const src of ['// d.look ist verboten', '/* aimCell(p) */', 'read(p, (d) => d.me().pos)', 'd.suggest()', "await p.page.locator('x').click()", 'route(p, c)']) assert.deepEqual(forbidden(src), [], src);
});

test('READABLE enthält nichts, was handelt', () => {
  for (const name of ['look', 'move', 'act', 'request', 'slot', 'gesture', 'photo', 'openInventory', 'openWheel', 'openAvatar', 'closeViews', 'setClock', 'startScene', 'viewScene', 'player', 'panels',
    'settleWater', 'sim', 'world', 'stage', 'hud', 'el']) assert.ok(!READABLE.includes(name), name);
});

test('tries zählt jeden Versuch und ist nach dem dritten rot', async () => {
  assert.equal(TRIES, 3);
  assert.equal(await tries('gleich', async () => 7), 7);
  assert.equal(await tries('beim dritten', async (n) => { if (n < 3) throw new Error(`Grund ${n}`); return n; }), 3);
  let runs = 0;
  await assert.rejects(tries('nie', async () => { runs += 1; throw new Error('klemmt'); }), /nie: auch der 3\. Versuch misslingt/);
  assert.equal(runs, 3);
  const [one, three, never] = await tries();
  assert.deepEqual([one.versuche, three.versuche, never.versuche], [1, 3, 3]);
  assert.deepEqual(three.gruende, ['Grund 1', 'Grund 2']);
  assert.ok(never.rot && !three.rot);
});
