// Namen in den Modulen der App:  node --test plan/glimmertal/tests/unit/namen.test.mjs
// Führt git zwei Zweige ohne Konflikt zusammen, kann ein Name fehlen, den der eine verschiebt und der andere weiter benutzt. Das fällt sonst erst
// auf, wenn die Zeile im Browser läuft. Hier wird jedes Modul unter glimmer/ gelesen, nicht ausgeführt: Jeder benutzte Name ist im Modul erklärt,
// importiert oder ein bekannter globaler, und jeder Import aus einem Modul der App wird dort auch ausgeführt. Doppelte Namen lehnt schon das Lesen ab.
// Den Parser (acorn) bringt Node mit. Er ist nur mit --expose-internals erreichbar, deshalb liest ein eigener Prozess.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mod } from '../lib.mjs';

const ROOT = path.dirname(fileURLToPath(mod('glimmer/play.js')));
// Was der Browser im Fenster oder im Worker bereitstellt und die App benutzt. Ein neuer Name gehört nur hierher, wenn ihn wirklich der Browser stellt.
const BROWSER = `window document self location screen Node IDBKeyRange requestAnimationFrame cancelAnimationFrame getComputedStyle matchMedia addEventListener removeEventListener
  Worker ImageData ResizeObserver MutationObserver RTCPeerConnection`.split(/\s+/);
// Von Node selbst, aber nicht im Browser vorhanden
const NODE_ONLY = ['process', 'global', 'Buffer', 'setImmediate', 'clearImmediate', 'require', 'module', 'exports', '__filename', '__dirname'];
const GLOBALS = new Set([...Object.getOwnPropertyNames(globalThis).filter((n) => !NODE_ONLY.includes(n)), ...BROWSER, 'undefined', 'arguments']);

const READER = `const { parse } = require('internal/deps/acorn/acorn/dist/acorn');
const out = {};
for (const [name, code] of Object.entries(JSON.parse(require('fs').readFileSync(0, 'utf8')))) {
  try { out[name] = { ast: parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true }) }; } catch (e) { out[name] = { error: e.message }; }
}
process.stdout.write(JSON.stringify(out, (k, v) => (typeof v === 'bigint' ? String(v) : v)));`;
const read = (sources) => JSON.parse(execFileSync(process.execPath, ['--expose-internals', '-e', READER], { input: JSON.stringify(sources), maxBuffer: 2 ** 30 }));

/** Namen, die ein Muster bindet: a, { a, b: c = 1 }, [a, ...b] */
function bound(p, out = []) {
  if (!p) return out;
  if (p.type === 'Identifier') out.push(p.name);
  else if (p.type === 'ObjectPattern') p.properties.forEach((q) => bound(q.type === 'RestElement' ? q.argument : q.value, out));
  else if (p.type === 'ArrayPattern') p.elements.forEach((q) => bound(q, out));
  else if (p.type === 'AssignmentPattern') bound(p.left, out);
  else if (p.type === 'RestElement') bound(p.argument, out);
  return out;
}
const isFunction = (n) => /^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/.test(n.type);
const children = (n) => Object.values(n).flat().filter((c) => c && typeof c.type === 'string');

/** Alle Namen des Moduls, die weder erklärt noch global sind, als „name (Zeile n)“. */
function unknown(ast) {
  const found = [];
  const use = (n, scope) => { for (let s = scope; s; s = s.up) if (s.names.has(n.name)) return; if (!GLOBALS.has(n.name)) found.push(`${n.name} (Zeile ${n.loc.start.line})`); };
  const open = (up, fn = false) => { const s = { up, names: new Set() }; s.fn = fn ? s : up.fn; return s; };
  const add = (scope, names) => names.forEach((name) => scope.names.add(name));
  // Erst alles erklären, was in diesem Bereich gilt, dann lesen: Ein Name darf vor seiner Zeile stehen. `var` gilt in der ganzen Funktion.
  const declare = (list, scope) => list.forEach((s) => {
    const n = s?.declaration && /^Export/.test(s.type) ? s.declaration : s;
    if (!n) return;
    if (n.type === 'VariableDeclaration' && n.kind !== 'var') n.declarations.forEach((d) => add(scope, bound(d.id)));
    else if (/^(Function|Class)Declaration$/.test(n.type) && n.id) add(scope, [n.id.name]);
    else if (n.type === 'ImportDeclaration') add(scope, n.specifiers.map((q) => q.local.name));
  });
  const vars = (n, scope) => { if (n.type === 'VariableDeclaration' && n.kind === 'var') n.declarations.forEach((d) => add(scope, bound(d.id))); children(n).forEach((c) => { if (!isFunction(c)) vars(c, scope); }); };
  function walk(n, scope) {
    if (!n) return;
    if (isFunction(n)) {
      const s = open(scope, true);
      if (n.type === 'FunctionExpression' && n.id) add(s, [n.id.name]);
      n.params.forEach((p) => add(s, bound(p)));
      if (n.body.type === 'BlockStatement') vars(n.body, s);
      n.params.forEach((p) => walk(p, s));
      return walk(n.body, s);
    }
    switch (n.type) {
      case 'Identifier': return use(n, scope);
      case 'Program': case 'BlockStatement': case 'StaticBlock': { const s = open(scope, n.type === 'Program'); declare(n.body, s); if (n.type !== 'BlockStatement') vars(n, s); return n.body.forEach((c) => walk(c, s)); }
      case 'SwitchStatement': { walk(n.discriminant, scope); const s = open(scope); n.cases.forEach((c) => declare(c.consequent, s)); return n.cases.forEach((c) => { walk(c.test, s); c.consequent.forEach((q) => walk(q, s)); }); }
      case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': { const s = open(scope); declare([n.init ?? n.left], s); return children(n).forEach((c) => walk(c, s)); }
      case 'CatchClause': { const s = open(scope); add(s, bound(n.param)); walk(n.param, s); return walk(n.body, s); }
      case 'ClassDeclaration': case 'ClassExpression': { const s = open(scope); if (n.id) add(s, [n.id.name]); walk(n.superClass, s); return walk(n.body, s); }
      case 'MemberExpression': walk(n.object, scope); return n.computed ? walk(n.property, scope) : undefined;
      case 'Property': case 'MethodDefinition': case 'PropertyDefinition': if (n.computed) walk(n.key, scope); return walk(n.value, scope);
      case 'LabeledStatement': return walk(n.body, scope);
      case 'BreakStatement': case 'ContinueStatement': case 'MetaProperty': case 'ImportDeclaration': case 'ExportAllDeclaration': return undefined;
      case 'ExportNamedDeclaration': if (n.source) return undefined; walk(n.declaration, scope); return n.specifiers.forEach((q) => walk(q.local, scope));
      default: return children(n).forEach((c) => walk(c, scope));
    }
  }
  walk(ast, null);
  return found;
}

/** Was ein Modul ausführt. `export * from` wird mitgeführt. */
function exported(name, asts, seen = new Set()) {
  const out = new Set();
  if (seen.has(name)) return out;
  seen.add(name);
  for (const n of asts[name].body) {
    if (n.type === 'ExportDefaultDeclaration') out.add('default');
    else if (n.type === 'ExportAllDeclaration') { if (n.exported) out.add(n.exported.name); else for (const e of exported(target(name, n.source.value), asts, seen)) out.add(e); }
    else if (n.type === 'ExportNamedDeclaration') {
      n.specifiers.forEach((s) => out.add(s.exported.name));
      if (n.declaration) (n.declaration.declarations?.flatMap((d) => bound(d.id)) ?? [n.declaration.id.name]).forEach((e) => out.add(e));
    }
  }
  return out;
}
const target = (from, source) => path.resolve(path.dirname(from), source);

test('der Leser findet fehlende Namen und meldet erklärte nicht', () => {
  const { gut, fehlt, doppelt } = read({
    gut: `import { a as b } from './x.js'; export const f = ({ c, d: [e = c] }, ...r) => { for (const i of r) later(i, e, b.zz); lp: for (;;) break lp; try { b(); } catch { v = 1; } var v; };
      function later() { class K { m() { return K; } } switch (1) { case 1: let q = { nie: 1 }; return [q, K, window]; } }`,
    fehlt: 'const f = (k) => {\n if (k) return lerp(1, 2, k); };\n{ const innen = 1; } f(innen);',
    doppelt: "import { lerp } from './x.js'; const lerp = 1;",
  });
  assert.deepEqual(unknown(gut.ast), []);
  assert.deepEqual(unknown(fehlt.ast), ['lerp (Zeile 2)', 'innen (Zeile 3)']);
  assert.match(doppelt.error, /already been declared/);
});

test('jeder Name in den Modulen der App ist erklärt, importiert oder global, jeder Import wird ausgeführt', () => {
  const files = fs.readdirSync(ROOT, { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => path.join(ROOT, f));
  const parsed = read(Object.fromEntries(files.map((f) => [f, fs.readFileSync(f, 'utf8')])));
  const problems = [], say = (f, text) => problems.push(`${path.relative(ROOT, f)}: ${text}`);
  const asts = {};
  for (const f of files) if (parsed[f].error) say(f, parsed[f].error); else asts[f] = parsed[f].ast;
  for (const [f, ast] of Object.entries(asts)) {
    unknown(ast).forEach((n) => say(f, `unbekannt ist ${n}`));
    for (const n of ast.body) {
      if (!n.source || !n.source.value.startsWith('.')) continue;
      const to = target(f, n.source.value);
      if (!to.startsWith(ROOT + path.sep)) continue;                 // core/ und vendor/ gehören nicht zur App
      if (!files.includes(to)) { say(f, `${n.source.value} gibt es nicht`); continue; }
      if (!asts[to]) continue;
      const names = exported(to, asts);
      for (const s of n.specifiers ?? []) {
        const name = s.type === 'ImportDefaultSpecifier' ? 'default' : s.type === 'ImportSpecifier' ? s.imported.name : s.type === 'ExportSpecifier' ? s.local.name : null;
        if (name && !names.has(name)) say(f, `${n.source.value} führt ${name} nicht aus`);
      }
    }
  }
  assert.deepEqual(problems, []);
  assert.ok(files.length > 100, 'die Module der App wurden gefunden');
});
