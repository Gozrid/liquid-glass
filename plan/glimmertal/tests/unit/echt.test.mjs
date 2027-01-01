// P1 · Die Tore echt-*.mjs handeln nur über echte Bedienung (tests/README.md, „Echte Bedienung“). Der Prüfhaken dient allein zum Lesen.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { APPS, ROOT, tally } from '../lib.mjs';
import { ASKS_FIGURE, READABLE, TRIES, finish, free, tries } from '../browser/echt.mjs';

const dir = path.join(import.meta.dirname, '../browser');
const files = fs.readdirSync(dir).filter((f) => /^echt.*\.mjs$/.test(f)).sort();
/** Hilfen anderer Tore, die den Blick stellen, die Uhr drehen, die Figur versetzen oder Aktionen ohne Eingabe auslösen. */
const HELPERS = ['look', 'lookAt', 'aimCell', 'approach', 'go', 'stride', 'walkTo', 'walkPath', 'clockTo', 'setClock', 'replaceWorld', 'useAt', 'confirmed', 'invoke',
  'journalAction', 'rightClick', 'inApp', 'sysOpen', 'dispatchEvent', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'TouchEvent', 'exitPointerLock', 'requestPointerLock'];
/** Kommentare weg, Texte bleiben: In ihnen stehen die Funktionen, die in der Seite laufen, nur selten, aber sie zählen mit. */
const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s;{(,])\/\/.*$/gm, '$1');

/** Aus anderen Hilfsdateien dürfen echt*.mjs nur das holen: Auskünfte, die Wegsuche, die Gegenprobe zu B2 und reine Rechnungen (Prüfwelt, Entscheidungen im Kampf). */
const IMPORTS = ['WIN', 'loaded', 'stateIs', 'way', 'sameLive', 'route', 'withoutPatch', 'playedWorld', 'open', 'moveOf', 'places'];
/** Die einzigen Stellen, die an read() vorbei an die Partie dürfen, Zeichen für Zeichen. Eine weitere braucht hier einen Eintrag. */
const EXACT = {
  'echt.mjs': ["const debug = document.querySelector('.win[data-app=\"glimmer\"] .glim')?._glimmer?.session?.play?.debug;", 'const v = debug[key];',
    'async function seen(p, fn, arg = null, ms = 15000)', 'await read(p, fn, arg);', 'await el.click();'],
  // Das Router-Tor vergleicht die Verbindung vor und nach dem Ausfall, davon weiß der Prüfhaken nichts
  'echt-router.mjs': ['ses(p, (s) => { window.__peer = s.net.peer; })', "ses(p, (s) => s.net.peer === window.__peer && !document.querySelector('.win[data-app=\"glimmer\"] .glim-panel'))",
    '(w) => document.querySelector(`${w} .glim`)._glimmer.session.net?.head ?? null'],
};
const ARGS = String.raw`\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)`;
/** Klicks von Playwright: page.mouse.click(…) und page.locator(…).first().click(). Jedes andere .click ist ein Element in der Seite. */
const REAL_CLICK = new RegExp(String.raw`page\.(?:mouse|locator${ARGS}(?:\.\w+${ARGS})*?)\.click(?=\()`, 'g');

/** Verbotenes in einem Quelltext, file schaltet dessen Ausnahmen aus EXACT frei. → ['look', 'debug.request', …] */
export function forbidden(src, file = '') {
  let text = code(src);
  const found = [];
  for (const name of HELPERS) if (new RegExp(`(?<![\\w$'"-])${name}\\b(?=\\s*[(,}]|\\s+(?:as|from)\\b)`).test(text)) found.push(name);
  text = text.replace(/(?:import|export)\s+([^;()]*?)\s+from\s+['"](\.[^'"]+)['"]/g, (_, what, from) => {
    if (/\/(?:echt|lib|router)\.mjs$/.test(from)) return '';
    const names = /^\{([^}]*)\}$/.exec(what)?.[1].split(',').map((n) => n.trim().split(/\s+as\s+/)[0]).filter(Boolean) ?? [what];
    for (const name of names) if (!IMPORTS.includes(name) && !(file === 'echt-router.mjs' && name === 'ses')) found.push(`import ${name}`);
    return '';
  });
  if (/import\(\s*['"`]\./.test(text)) found.push('import(…)');
  for (const part of EXACT[file] ?? []) text = text.replace(part, '');
  for (const [, name] of text.matchAll(/(?<![\w$'"-])(dbg|ses|_glimmer)\b/g)) found.push(name);
  for (const [, name] of text.matchAll(/(?<![\w$.])(?:d|debug)\??\.([A-Za-z_]\w*)/g)) if (!READABLE.includes(name)) found.push(`debug.${name}`);
  if (/(?<![\w$.])(?:d|debug)\.suggest\(\s*[^)\s]/.test(text)) found.push('debug.suggest(…)');
  if (/(?<![\w$.])(?:d|debug)(?:\?\.)?\[/.test(text)) found.push('debug[…]');
  if (/=\s*(?:d|debug)\s*[;,]/.test(text)) found.push('debug unter anderem Namen');
  // Nur unter dem Namen d findet die Suche oben, was eine Auskunft liest
  if (/(?<![\w$.])(?:read|seen)\([^,()]+,(?!\s*(?:async\s*)?(?:\(\s*d\s*[,)]|d\s*=>))/.test(text)) found.push('read() ohne d');
  if (/\.click\b|\[\s*['"`]click['"`]\s*\]/.test(text.replace(REAL_CLICK, ''))) found.push('element.click()');
  if (/\.(?:submit|requestSubmit)\(|\.(?:value|checked)\s*=(?!=)/.test(text)) found.push('Feld oder Formular in der Seite');
  return [...new Set(found)];
}

test('alle Dateien echt*.mjs sind da und nutzen keine verbotene Abkürzung', () => {
  for (const f of ['echt.mjs', 'echt-maus.mjs', 'echt-touch.mjs', 'echt-router.mjs', 'echt-kampf.mjs', 'echt-stoff.mjs', 'echt-dorf.mjs', 'echt-raetsel.mjs']) assert.ok(files.includes(f), `${f} fehlt`);
  for (const f of files) assert.deepEqual(forbidden(fs.readFileSync(path.join(dir, f), 'utf8'), f), [], f);
  // Nur finish() macht rote Schritte zu Fehlern
  for (const f of files.filter((f) => f !== 'echt.mjs')) assert.match(code(fs.readFileSync(path.join(dir, f), 'utf8')), /process\.exit\(await finish\(/, f);
});

test('die Suche findet jede Abkürzung', () => {
  for (const src of ['dbg(p, (d) => d.look(0, 1))', 'd.act("break")', 'dbg(p, (d) => d.request("block.set", {}))', 'd.move(1, 0)', 'd.slot(3)', 'd.setClock(9)', 'd.openInventory()', 'd.suggest(true)',
    'debug.look(1, 2)', 'd.sim.setClock(4)', "import { lookAt } from './6i-hilfen.mjs';", 'await aimCell(p, c)', 'await go(p, a)', 'stride(p, c)', 'clockTo(4)', 'replaceWorld(w)', 'await walkTo(p, a)',
    'window.dispatchEvent(new KeyboardEvent("keyup"))', "import { stride as gehe } from './6i-hilfen.mjs';"]) assert.ok(forbidden(src).length, src);
  // Aus der Prüfung von PR 23: direkte Spielaktionen an read() vorbei
  for (const src of ["ses(p, (s) => s.play.debug.request('block.set', {}))", "ses(p, (s) => s.play.debug.act('break'))", 'ses(p, (s) => s.play.debug.move(0, 1))', 'dbg(p, (x) => x.request("block.set", {}))',
    "dbg(p, (d) => d['request']('block.set', {}))", 'dbg(p, ({ request }) => request("block.set", {}))', "page.evaluate(() => document.querySelector('button').click())",
    "read(p, (d) => d['request']('block.set'))", 'read(p, ({ request }) => request("block.set"))', 'read(p, (x) => x.request("block.set"))', 'read(p, (d) => { const { request } = d; request(); })',
    'read(p, (d) => { const x = d; x.request(); })', 'seen(p, request)', "p.page.evaluate((w) => document.querySelector(w)?._glimmer.session.play.debug.request('block.set'))",
    "p.page.locator('button').evaluate((el) => el.click())", "p.page.evaluate(() => document.querySelector('button')['click']())", 'p.page.evaluate(() => { document.querySelector("input").value = "x"; })',
    "import { dbg as lies } from './1i-licht-mess.mjs';", "import * as alles from './1i-licht-mess.mjs';", "import { ses } from './1i-licht-mess.mjs';", "import { clickAll } from './7q-hilfen.mjs';",
    "const m = await import('./6i-hilfen.mjs');", "import { inApp } from '../lib.mjs';", "await inApp(p.page, (x) => x.session.play.debug.act('break'))", "await sysOpen(p.page, 'glimmer')"]) assert.ok(forbidden(src).length, src);
  // Auch im Router-Tor gelten nur die eingetragenen Stellen
  assert.ok(forbidden("ses(p, (s) => s.play.debug.request('block.set', {}))", 'echt-router.mjs').length);
  assert.ok(forbidden('ses(p, (s) => { window.__peer = s.net.peer; }); ses(p, (s) => s.play)', 'echt-router.mjs').length);
  for (const src of ['// d.look ist verboten', '/* aimCell(p) */', 'read(p, (d) => d.me().pos)', 'd.suggest()', "await p.page.locator('x').click()", 'route(p, c)', "p.page.locator(inLobby('copy')).first().click()", 'await p.page.mouse.click(...p.at)',
    "import { WIN, sameLive } from './1i-licht-mess.mjs';", "addEventListener('click', count)", 'seen(p, d => d.me(), null, 4000)']) assert.deepEqual(forbidden(src), [], src);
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

const board = () => {
  const run = { dir: fs.mkdtempSync(path.join(os.tmpdir(), 'echt-unit-')), id: 'unit' }, t = tally();
  return { t, end: async () => { try { const failed = await finish(t, run, {}, [], 'unit'); return { failed, files: fs.readdirSync(run.dir).map((f) => fs.readFileSync(path.join(run.dir, f), 'utf8')).join('\n') }; } finally { fs.rmSync(run.dir, { recursive: true }); } } };
};

test('ein roter innerer Schritt ist endgültig und macht das Tor rot', async ({ mock }) => {
  mock.method(console, 'log', () => {});
  let inner = 0, outer = 0;
  await assert.rejects(tries('außen', async () => {
    outer += 1;
    if (outer > 1) return;                                                  // der zweite Versuch gelänge
    await tries('innen', async () => { inner += 1; throw new Error('klemmt'); });
  }), /innen: auch der 3\. Versuch misslingt/);
  assert.deepEqual([outer, inner], [1, 3]);
  // Fängt ein Tor den Fehler selbst ab, bleibt es trotzdem rot
  await tries('verschluckt', async () => { throw new Error('klemmt auch'); }).catch(() => {});
  const { t, end } = board(), { failed } = await end();
  for (const step of ['innen', 'verschluckt']) assert.ok(t.lines.some((l) => l.startsWith('FAIL') && l.includes(step)), step);
  assert.equal(failed, (await tries()).filter((s) => s.rot).length);
});

/** Gerät mit Tafeln, die erst beim soundsovielten Klick zugehen. views: { crate: 1, … } */
const fake = (name, views) => {
  const clicks = [];
  const first = (sel) => (sel.includes('resume') || sel.includes('data-view="avatar"') ? null : Object.keys(views).find((v) => views[v] > 0 && (!/data-view="/.test(sel) || sel.includes(`data-view="${v}"`))));
  const locator = (sel) => ({ first() { return this; }, isVisible: async () => !!first(sel), getAttribute: async () => first(sel), evaluate: async () => first(sel),
    click: async () => { const v = first(sel); clicks.push(v); views[v] -= 1; }, waitFor: async () => { if (first(sel)) throw new Error('Timeout'); } });
  return { name, touch: false, page: { locator }, clicks };
};
test('free zählt jeden verlorenen Klick auf den Knopf einer Tafel', async () => {
  const steps = async (name) => (await tries()).filter((s) => s.schritt.startsWith(`${name}:`)).map((s) => [s.versuche, !!s.rot]);
  const two = fake('zwei Tafeln', { crate: 1, inventory: 1 });
  await free(two);
  assert.deepEqual(two.clicks, ['crate', 'inventory']);
  assert.deepEqual(await steps('zwei Tafeln'), [[1, false], [1, false]], 'verschiedene Tafeln sind keine Wiederholung');
  await free(fake('zwei verloren', { crate: 3 }));
  assert.deepEqual(await steps('zwei verloren'), [[3, false]]);
  const lost = fake('drei verloren', { crate: 4 });
  await assert.rejects(free(lost), /auch der 3\. Versuch misslingt/);
  assert.equal(lost.clicks.length, 3);
  assert.deepEqual(await steps('drei verloren'), [[3, true]]);
});

test('Berichte nennen Pfade ab dem Projektordner und keinen Kontonamen', async ({ mock }) => {
  mock.method(console, 'log', () => {});
  await tries('Pfad', async (n) => { if (n < 2) throw new Error(`aus ${ROOT}/assets/x.js und ${os.homedir()}/y`); });
  const { t, end } = board();
  t.check('Durchlauf ohne Abbruch', false, new Error('Probe').stack);
  const { files } = await end();
  assert.ok(!files.includes(os.homedir()), files);
  assert.match(files, /plan\/glimmertal\/tests\/unit\/echt\.test\.mjs:\d+/);
});

test('together verlangt in diesem Stand den Figuren-Editor beim ersten Betreten (B10)', () => {
  // Greift das Muster nicht mehr, würde together() den Editor nicht mehr verlangen. Nur Gegenproben mit alten Ständen dürfen ohne ihn laufen
  assert.match(fs.readFileSync(path.join(APPS, 'glimmer/play.js'), 'utf8'), ASKS_FIGURE);
  assert.ok(!ASKS_FIGURE.test('openAvatar: () => openAvatar(),'));
});
