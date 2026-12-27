// 0C-B Stufe 2 · reine Prüfungen: Ankermarken (render/actors.js) und Modulgrenzen des Editors.
//   node --test plan/glimmertal/tests/unit/0c-b2.test.mjs
// Der Editor selbst braucht DOM und WebGL; ihn prüft browser/0c-b.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APPS, mod } from '../lib.mjs';

const { markParts, ANCHOR_COLORS } = await import(mod('glimmer/render/actors.js'));

/** Mittelpunkt und halbe Ausdehnung eines Teils aus seiner Matrix (Verschiebung + Skalierung, keine Drehung). */
const extent = (part) => {
  const m = part.m;
  return { c: [m[12], m[13], m[14]], h: [Math.abs(m[0]) / 2, Math.abs(m[5]) / 2, Math.abs(m[10]) / 2] };
};
const same = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-6);

test('Ankermarken: je Ankerart eine eigene Farbe, dazu ein dunkler Saum', () => {
  const kinds = ['spawn', 'door', 'path'];
  const colors = kinds.map((k) => ANCHOR_COLORS[k]);
  assert.equal(new Set(colors.map((c) => c.join())).size, 3, 'drei verschiedene Farben');
  for (const kind of kinds) {
    const parts = markParts({ pos: [4, 20, -2], kind: 'anchor', anchorKind: kind });
    assert.ok(parts.length >= 10, `${kind}: genug Teile`);
    const own = parts.filter((p) => same(p.color, ANCHOR_COLORS[kind]));
    const dark = parts.filter((p) => p.color.every((v) => v < 0.15));
    assert.ok(own.length >= 4, `${kind}: Farbe der Art`);
    assert.ok(dark.length >= 4, `${kind}: dunkler Saum für hellen Grund`);
    assert.ok(parts.every((p) => p.glow === 1), 'unbeleuchtet: gleich lesbar in Schatten und Sonne');
    for (const p of parts) {
      const { c, h } = extent(p);
      assert.ok(c[0] - h[0] >= 4 - 0.1 && c[0] + h[0] <= 5 + 0.1, `${kind}: bleibt in x in der Zelle`);
      assert.ok(c[2] - h[2] >= -2 - 0.1 && c[2] + h[2] <= -1 + 0.1, `${kind}: bleibt in z in der Zelle`);
      assert.ok(c[1] - h[1] >= 20 && c[1] + h[1] <= 20 + 1.8, `${kind}: steht auf dem Boden der Zelle, nicht höher als eine Figur`);
    }
  }
  const active = markParts({ pos: [0, 0, 0], kind: 'anchor', anchorKind: 'door', active: true });
  const plain = markParts({ pos: [0, 0, 0], kind: 'anchor', anchorKind: 'door' });
  assert.ok(active.length > plain.length, 'gewählter Anker hebt sich ab');
  const unknown = markParts({ pos: [0, 0, 0], kind: 'anchor', anchorKind: 'story' });
  assert.ok(unknown.some((p) => same(p.color, [1, 1, 1])), 'unbekannte Art: weiß');
});

test('Zielrahmen unverändert: zwölf Leisten, weiß für hit, gelb für adjacent', () => {
  const hit = markParts({ pos: [1, 2, 3], kind: 'hit' });
  const adj = markParts({ pos: [1, 2, 3], kind: 'adjacent' });
  assert.equal(hit.length, 12);
  assert.equal(adj.length, 12);
  assert.ok(hit.every((p) => same(p.color, [1, 1, 1])));
  assert.ok(adj.every((p) => same(p.color, [1, 0.86, 0.35])));
});

test('Editor: Modulgrenzen und Kopfkommentar', () => {
  const src = fs.readFileSync(path.join(APPS, 'glimmer/builder/editor.js'), 'utf8');
  assert.match(src.split('\n')[0], /^\/\/ editor\.js — /);
  assert.match(src, /mountEditor\(root, \{ blocks, shipped, origin, drafts, meta, onBack, onTestWorld \}\) → \{ dispose, calm, debug \}/);
  const imports = [...src.matchAll(/^import .* from '([^']+)';$/gm)].map((m) => m[1]);
  assert.ok(imports.length > 0);
  for (const spec of imports) assert.ok(spec.startsWith('.'), `nur relative Importe: ${spec}`);
  for (const banned of ['session.js', 'play.js', 'net/', 'state.js']) assert.ok(!imports.some((s) => s.includes(banned)), `kein Import von ${banned}`);
  assert.match(src, /style\('glimmer-editor'/);
  assert.match(src, /glimUi/, 'Leiste mit data-glim-ui');
  assert.match(src, /prefers-reduced-motion/);
  assert.ok(!/(window|document)\.addEventListener/.test(src), 'keine eigenen Lauscher an window oder document');
});
