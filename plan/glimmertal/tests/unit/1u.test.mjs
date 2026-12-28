// 1U · Figuren und Oberfläche — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/1u.test.mjs
// Die Module unter ui/ brauchen im Browser core/util.js, os/kit.js und os/vfs.js. Für Node ersetzt ein Lade-Haken
// (module.registerHooks) diese drei durch kleine Ersatzmodule: Stile werden verworfen, das Dateisystem liegt in einer Map.
// So lassen sich die reinen Teile prüfen: Tastenbelegung, Leiste ordnen, Meldungen, Zufallsaussehen, Gestenzeichen,
// Fotoname und Ablage samt Kollisionen. Dazu Herkunft der Importe und keine Benutzerpfade in den Dateien.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { APPS, mod } from '../lib.mjs';

const js = (src) => `data:text/javascript,${encodeURIComponent(src)}`;
const STUBS = {
  '/assets/js/core/util.js': js(`export const h = () => { throw new Error('kein DOM'); };
    export const coarse = { matches: false, addEventListener() {} };`),
  '/assets/js/os/kit.js': js(`export const style = () => {};
    export const pad2 = (n) => String(n).padStart(2, '0');
    export const readFile = async (blob) => 'data:' + blob.type + ';base64,' + Buffer.from(await blob.arrayBuffer()).toString('base64');`),
  '/assets/js/os/vfs.js': js(`export const HOME = '/Benutzer/gast';
    export const ready = Promise.resolve();
    const fsMap = globalThis.__fakeFs = new Map([['/', { dir: true }], ['/Benutzer', { dir: true }], [HOME, { dir: true }]]);
    const parent = (p) => p.slice(0, p.lastIndexOf('/')) || '/';
    export const vfs = {
      exists: (p) => fsMap.has(p),
      isDir: (p) => !!fsMap.get(p)?.dir,
      mkdir(p) { if (fsMap.has(p)) throw new Error('Existiert bereits: ' + p); if (!fsMap.get(parent(p))?.dir) throw new Error('Kein solcher Ordner'); fsMap.set(p, { dir: true }); },
      write(p, data, mime) { if (!fsMap.get(parent(p))?.dir) throw new Error('Kein solcher Ordner'); fsMap.set(p, { data: String(data), mime }); },
      read: (p) => fsMap.get(p).data,
      unique(dir, name) {
        if (!fsMap.has(dir + '/' + name)) return name;
        const i = name.lastIndexOf('.');
        for (let k = 2; ; k++) { const c = name.slice(0, i) + ' ' + k + name.slice(i); if (!fsMap.has(dir + '/' + c)) return c; }
      },
    };`),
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
const avatar = await import(mod('glimmer/ui/avatar.js'));
const photo = await import(mod('glimmer/ui/photo.js'));
const { LOOKS, LOOK_FIELDS, validateLook } = await import(mod('glimmer/content/looks.js'));
const { GESTURES } = await import(mod('glimmer/content/gestures.js'));
const { createBlocks } = await import(mod('glimmer/content/blocks.js'));

const UI = ['ui/input.js', 'ui/hud.js', 'ui/avatar.js', 'ui/photo.js'];

test('Herkunft: nur relative Importe ausgelieferter Module, nichts aus plan/, keine Benutzerpfade', () => {
  const root = path.join(APPS, 'glimmer');
  const allowed = [
    path.join(APPS, '../../../core/util.js'), path.join(APPS, '../../kit.js'), path.join(APPS, '../../vfs.js'),
    path.join(root, 'content/looks.js'), path.join(root, 'content/gestures.js'), path.join(root, 'content/blocks.js'),
    path.join(root, 'content/items.js'),                 // seit 1K: hud.js nimmt Name und Farbe von Gegenständen aus itemDef (10.5)
    path.join(root, 'ui/item-icons.js'),                 // seit 2U-N: gemeinsame Gegenstandssymbole (11.14)
    path.join(root, 'ui/pixels.js'),                     // Pixelzeichen der Touch-Steuerung und des Baumeisters
    path.join(root, 'ui/patch.js'),                      // seit Korrektur B2: Tafeln und Leiste zeichnen neu, ohne neu zu bauen
    path.join(root, 'ui/item-info.js'),                  // seit Korrektur H3: ein Satz je Ding, Jahreszeiten und Suche (rein)
    path.join(root, 'ui/compass.js'),                    // seit Korrekturen G13, B13: Himmelsrichtungen für Kompass und Karte
    path.join(root, 'content/farm.js'),                  // seit Korrektur H16: derselbe Satz für Ablehnung und Hinweis (PETS_AT_NIGHT)
    ...UI.map((f) => path.join(root, f)),
  ].map((p) => path.resolve(p));
  for (const rel of UI) {
    const file = path.join(root, rel);
    const src = fs.readFileSync(file, 'utf8');
    for (const [, spec] of src.matchAll(/^\s*import\s[^'"]*['"]([^'"]+)['"]/gm)) {
      assert.ok(spec.startsWith('.'), `${rel}: nur relative Importe (${spec})`);
      const target = path.resolve(path.dirname(file), spec);
      assert.ok(allowed.includes(target), `${rel}: Import ${spec} ist nicht vorgesehen`);
      assert.ok(fs.existsSync(target), `${rel}: ${spec} fehlt`);
    }
    assert.doesNotMatch(src, /plan\/|\/Users\//, `${rel}: kein Verweis auf plan/ oder ein Benutzerverzeichnis`);
    assert.match(src.split('\n').slice(0, 2).join(' '), /^\/\/ \S+\.js — Glimmertal: .*Eigentümer: Bedienung \(U\)/, `${rel}: Kopfkommentar`);
  }
});

test('Tasten: neue Auslöser nach Lage, ohne Überschneidung mit der bisherigen und der Editorbelegung', () => {
  const { KEYS, EDITOR_KEYS } = input;
  const PLAY_ACTIONS = input.PLAY_ACTIONS.slice(0, 5);    // die Auslöser aus 1U; 1K hängt 'use' und 'thread' an (1k-u.test.mjs)
  assert.deepEqual(PLAY_ACTIONS, ['gesture', 'inventory', 'photo', 'suggest', 'accept']);
  assert.deepEqual(PLAY_ACTIONS.map((a) => KEYS[a]), ['KeyG', 'KeyE', 'KeyP', 'KeyF', 'KeyR']);
  const taken = new Set([...Object.keys(KEYS.move), KEYS.jump, KEYS.camera, KEYS.menu, 'KeyB', 'ShiftLeft', 'Tab', 'KeyZ', 'KeyY']);
  for (const a of PLAY_ACTIONS) assert.ok(!taken.has(KEYS[a]), `${a}: ${KEYS[a]} ist schon belegt`);
  assert.equal(new Set(PLAY_ACTIONS.map((a) => KEYS[a])).size, 5);
  assert.equal(EDITOR_KEYS.mode, 'KeyB, bei eingefangenem Zeiger auch Tab', 'Editorbelegung unverändert');
  assert.equal(KEYS.camera, 'KeyV');
  assert.equal(KEYS.menu, 'Escape');
});

test('Meldungen: neue Ablehnungsgründe und Sicherungsstände', () => {
  for (const code of ['invalid', 'too_many', 'no_ghost']) {
    assert.ok(hud.REASONS[code] && hud.reasonText(code) !== code, code);
    assert.match(hud.reasonText(code), /^[A-ZÄÖÜ].*[.!]$/, `${code}: ganzer Satz`);
  }
  assert.equal(hud.reasonText('out_of_reach'), 'Zu weit weg.', 'bisherige Meldungen bleiben');
  assert.equal(hud.reasonText('etwas_neues'), 'etwas_neues');
  assert.deepEqual(Object.keys(hud.SAVE_TEXT), ['saving', 'local', 'both', 'error', 'none']);
});

test('Leiste: fullBar übernimmt nur gültige Leisten, sonst Tabellenfolge', () => {
  const { index } = createBlocks();
  const bar = ['block.stone', null, 'block.grass', null, null, null, null, null, 'block.lantern'];
  assert.deepEqual(hud.fullBar({ items: {}, bar }, index), bar);
  assert.notEqual(hud.fullBar({ items: {}, bar }, index), bar, 'Kopie');
  const items = { 'block.lantern': 4, 'block.plank': 0, 'block.grass': 3, 'block.stone': 9 };
  const ordered = ['block.grass', 'block.stone', 'block.plank', 'block.lantern', null, null, null, null, null];
  assert.deepEqual(hud.fullBar({ items }, index), ordered);
  for (const broken of [bar.slice(0, 8), [...bar.slice(0, 8), 'block.stone'], [...bar.slice(0, 8), 7], [...bar.slice(0, 8), ''], 'quatsch']) {
    assert.deepEqual(hud.fullBar({ items, bar: broken }, index), ordered, `ungültig: ${JSON.stringify(broken)}`);
  }
  const many = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`item.${String.fromCharCode(108 - i)}`, 1]));
  const nine = hud.fullBar({ items: many });
  assert.equal(nine.length, 9);
  assert.deepEqual(nine, [...Object.keys(many)].sort().slice(0, 9));
  assert.deepEqual(hud.fullBar(null), Array(9).fill(null));
});

test('Leiste: legen, tauschen, leeren halten neun Plätze und jede Kennung höchstens einmal', () => {
  const b0 = ['a', 'b', null, null, null, null, null, null, null];
  assert.deepEqual(hud.placeOnBar(b0, 'c', 2), ['a', 'b', 'c', null, null, null, null, null, null]);
  assert.deepEqual(hud.placeOnBar(b0, 'c', 0), ['c', 'b', null, null, null, null, null, null, null], 'verdrängt a von der Leiste');
  assert.deepEqual(hud.placeOnBar(b0, 'a', 1), ['b', 'a', null, null, null, null, null, null, null], 'wandert und tauscht');
  assert.deepEqual(hud.placeOnBar(b0, 'a', 8), [null, 'b', null, null, null, null, null, null, 'a']);
  assert.deepEqual(hud.placeOnBar(b0, 'a', 0), b0);
  assert.deepEqual(hud.swapBar(b0, 0, 5), [null, 'b', null, null, null, 'a', null, null, null]);
  assert.deepEqual(hud.clearBar(b0, 1), ['a', null, null, null, null, null, null, null, null]);
  assert.deepEqual(b0, ['a', 'b', null, null, null, null, null, null, null], 'Eingabe bleibt unverändert');
  // Zufallsfolge: Invarianten nach jedem Schritt
  let seed = 7;
  const rand = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'];
  let bar = Array(9).fill(null);
  for (let step = 0; step < 2000; step++) {
    const op = rand(3);
    bar = op === 0 ? hud.placeOnBar(bar, ids[rand(ids.length)], rand(9)) : op === 1 ? hud.swapBar(bar, rand(9), rand(9)) : hud.clearBar(bar, rand(9));
    const used = bar.filter(Boolean);
    assert.equal(bar.length, 9);
    assert.equal(new Set(used).size, used.length, `Schritt ${step}: doppelt ${JSON.stringify(bar)}`);
    assert.ok(bar.every((x) => x === null || ids.includes(x)));
  }
});

test('Figuren: randomLook liefert immer Gültiges und erreicht jede Auswahl', () => {
  assert.deepEqual(Object.keys(avatar.randomLook(() => 0)), LOOK_FIELDS);
  for (const r of [0, 0.5, 0.999999, 1]) {
    const look = avatar.randomLook(() => r);
    assert.deepEqual(validateLook(look), look, `rand = ${r}`);
  }
  let s = 1;
  const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const seen = Object.fromEntries(LOOK_FIELDS.map((f) => [f, new Set()]));
  for (let i = 0; i < 3000; i++) {
    const look = avatar.randomLook(rand);
    for (const f of LOOK_FIELDS) seen[f].add(look[f]);
  }
  for (const f of LOOK_FIELDS) assert.equal(seen[f].size, LOOKS[f].length, `${f}: alle ${LOOKS[f].length} Möglichkeiten`);
});

test('Gesten: jede Geste hat ein Zeichen, das Rad zeigt höchstens neun mit Ziffer', () => {
  assert.equal(GESTURES.length, 9);
  for (const g of GESTURES) assert.ok(avatar.GESTURE_SIGNS[g.id], `${g.id}: Zeichen fehlt`);
  assert.equal(new Set(Object.values(avatar.GESTURE_SIGNS)).size, Object.keys(avatar.GESTURE_SIGNS).length, 'Zeichen unterscheidbar');
});

test('Foto: Name mit Datum und Uhrzeit, Ablage unter Bilder/Glimmertal, keine Kollisionen', async () => {
  const when = new Date(2026, 11, 2, 9, 4, 5);
  assert.equal(photo.photoName(when), 'Glimmertal 2026-12-02 09.04.05.png');
  assert.equal(photo.photoName(when.getTime(), 'image/jpeg'), 'Glimmertal 2026-12-02 09.04.05.jpg');
  assert.equal(photo.PHOTO_DIR, '/Benutzer/gast/Bilder/Glimmertal');
  const png = new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], { type: 'image/png' });
  const a = await photo.savePhoto(png, { now: when });
  assert.deepEqual(a, { path: '/Benutzer/gast/Bilder/Glimmertal/Glimmertal 2026-12-02 09.04.05.png', name: 'Glimmertal 2026-12-02 09.04.05.png' });
  const fake = globalThis.__fakeFs;
  assert.ok(fake.get('/Benutzer/gast/Bilder').dir && fake.get(photo.PHOTO_DIR).dir, 'Ordner angelegt');
  assert.equal(fake.get(a.path).mime, 'image/png');
  assert.equal(fake.get(a.path).data, 'data:image/png;base64,iVBORw0KGgo=');
  const [b, c] = await Promise.all([photo.savePhoto(png, { now: when }), photo.savePhoto(png, { now: when })]);
  assert.deepEqual([b.name, c.name], ['Glimmertal 2026-12-02 09.04.05 2.png', 'Glimmertal 2026-12-02 09.04.05 3.png']);
  const untyped = await photo.savePhoto(new Blob([new Uint8Array([1, 2, 3])]), { now: when.getTime() + 1000 });
  assert.equal(untyped.name, 'Glimmertal 2026-12-02 09.04.06.png');
  assert.match(fake.get(untyped.path).data, /^data:image\/png;base64,/, 'ohne Bildtyp gilt PNG');
  const jpg = await photo.savePhoto(new Blob([new Uint8Array([255, 216])], { type: 'image/jpeg' }), { now: when });
  assert.equal(jpg.name, 'Glimmertal 2026-12-02 09.04.05.jpg');
  await assert.rejects(photo.savePhoto(null), /Keine Aufnahme/);
  await assert.rejects(photo.savePhoto(new Blob([])), /Keine Aufnahme/);
});
