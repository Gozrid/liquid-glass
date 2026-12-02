// 2u-symbole.test.mjs — Glimmertal: Vollständigkeit, Formen und sichere SVG-Pfade im Gegenstandskatalog.
// Eigentümer: Bedienung (U) · Vertrag: technik.md 11.8 und 11.14.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CROPS } from '../../../../assets/js/os/store/apps/glimmer/content/farm.js';
import { ITEMS, ITEM_KINDS, itemDef } from '../../../../assets/js/os/store/apps/glimmer/content/items.js';
import { itemIcon } from '../../../../assets/js/os/store/apps/glimmer/ui/item-icons.js';

test('alle Kataloggegenstände liefern reproduzierbare eigenständige SVG-Pfade', () => {
  for (const def of ITEMS) {
    const shape = itemIcon(def);
    const paths = shape.matchAll(/<path d="[MLCQAZHVST0-9.,\s-]+" fill="(?:currentColor|rgb\([0-9 ]+\))" [^<>]+\/>/gi);
    assert.equal(Array.from(paths, (path) => path[0]).join(''), shape, def.id);
    assert.ok(shape.length > 0, def.id);
    assert.doesNotMatch(shape, /href|script|url\(|\son\w+=/i);
    assert.equal(itemIcon({ ...def }), shape);
  }
  assert.equal(itemIcon(null), null);
  assert.equal(itemIcon({ id: 12, kind: 'seed' }), null);
  assert.equal(itemIcon({ id: 'block.stone', kind: 'block' }), null);
});

test('alle Arten, Werkzeugfamilien und Tierarten besitzen unterscheidbare Umrisse', () => {
  function distinct(defs) {
    assert.equal(new Set(defs.map(itemIcon)).size, defs.length);
  }
  distinct(ITEM_KINDS.map(kind => ITEMS.find(i => i.kind === kind)));
  distinct(ITEMS.filter(i => i.kind === 'animal'));
  distinct(['item.egg','item.milk.cow','item.wool','item.honey'].map(itemDef));
  distinct([itemDef('item.tool.hoe.wood'), itemDef('item.tool.can.wood'), { id: 'item.tool.new.wood', kind: 'tool' }]);
  for (const family of ['hoe','can']) {
    assert.equal(new Set(ITEMS.filter(i => i.id.startsWith('item.tool.' + family + '.')).map(itemIcon)).size, 1);
  }
});

test('das Korn auf jedem Saatguttütchen übernimmt die Farbe seiner Ernte', () => {
  for (const crop of CROPS) {
    const seed = itemDef(crop.seed);
    const color = itemDef(crop.produce).color.join(' ');
    assert.ok(itemIcon(seed).includes(`fill="rgb(${color})"`), crop.id);
  }
});
