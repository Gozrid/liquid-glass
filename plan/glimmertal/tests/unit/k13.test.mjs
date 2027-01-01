// k13 · Korrekturen B24 bis B27: die reinen Teile.
//   node --test plan/glimmertal/tests/unit/k13.test.mjs
import { registerHooks } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';

// ui/journal.js und ui/controls.js brauchen sonst eine Seite
const source = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
const stubs = { '/assets/js/core/util.js': source("export const h = () => { throw new Error('kein DOM'); }; export const coarse = { matches: false, addEventListener() {} };"),
  '/assets/js/os/kit.js': source('export const style = () => {};') };
const hook = registerHooks({ resolve(specifier, context, next) {
  const result = next(specifier, context);
  const file = Object.keys(stubs).find((f) => result.url.endsWith(f));
  return file ? { url: stubs[file], format: 'module', shortCircuit: true } : result;
} });
const { journalPins } = await import(mod('glimmer/ui/journal.js'));

const { toBar } = await import(mod('glimmer/sim/inventory.js'));
const { friendNews, friendText } = await import(mod('glimmer/sim/village.js'));
const { FRIEND_UNLOCKS } = await import(mod('glimmer/content/people/unlocks.js'));
const { PEOPLE } = await import(mod('glimmer/content/people/index.js'));
const { HAND, giftView } = await import(mod('glimmer/ui/controls.js'));
const I = await import(mod('glimmer/ui/invite.js'));
const { HUG_DISTANCE } = await import(mod('glimmer/content/gestures.js'));
hook.deregister();

// ---------- B27 ----------
test('B27: Ein neuer Gegenstand nimmt bei voller Leiste den ersten aufgebrauchten Platz', () => {
  const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'];
  const inv = { items: { a: 1, b: 2, d: 1, e: 1, f: 1, h: 1, i: 1, neu: 3 }, bar: names };           // c und g sind aufgebraucht
  assert.deepEqual(toBar(inv, 'neu').bar, ['a', 'b', 'neu', 'd', 'e', 'f', 'g', 'h', 'i']);
  assert.deepEqual(inv.bar, names, 'das Original bleibt');
  assert.deepEqual(toBar({ ...inv, bar: ['a', 'b', 'c', 'd', null, 'f', 'g', 'h', 'i'] }, 'neu').bar[4], 'neu', 'ein freier Platz geht vor');
  assert.deepEqual(toBar({ ...inv, bar: ['a', 'b', 'neu', 'd', 'e', 'f', 'g', 'h', 'i'] }, 'neu').bar[6], 'g', 'liegt er schon da, bleibt alles');
  const full = { items: Object.fromEntries([...names, 'neu'].map((id) => [id, 1])), bar: names };
  assert.deepEqual(toBar(full, 'neu').bar, names, 'ohne aufgebrauchten Platz bleibt die Leiste');
});

test('B27: Der Probestollen steht nur in Welten der Hofprobe auf der Karte', () => {
  const anchors = [{ placeId: 'stollen', id: 'eingang', pos: [1, 2, 3] }, { placeId: 'lindhain', id: 'platz', pos: [4, 5, 6] }];
  const ids = (trial) => journalPins({ actors: {}, actorId: 'a', anchors, view: null, trial }).map((p) => p.id);
  assert.deepEqual(ids(false), ['lindhain']);
  assert.deepEqual(ids(true), ['stollen', 'lindhain']);
});

// ---------- B26 ----------
test('B26: Alle 36 Freundschaftsstufen nennen Person und Satz, zwei auf einmal ergeben zwei Meldungen', () => {
  assert.equal(FRIEND_UNLOCKS.length, 36);
  for (const u of FRIEND_UNLOCKS) {
    const name = PEOPLE.find((p) => p.id === u.personId).name;
    assert.ok(name && u.text.length > 10, u.id);
    assert.equal(friendText(u), `${name}: ${u.text}`);
  }
  assert.equal(new Set(FRIEND_UNLOCKS.map(friendText)).size, 36);
  const [one, two] = ['hedda', 'lotte'].map((id) => FRIEND_UNLOCKS.find((u) => u.personId === id));
  const rep = (n) => ({ villageReputation: { [one.personId]: { value: n }, [two.personId]: { value: n } } });
  const news = friendNews(rep(0), rep(Math.max(one.reputation, two.reputation)));
  assert.ok(news.includes(one) && news.includes(two), 'beide Stufen kommen an');
});

// ---------- B24 ----------
test('B24: Jede Gabe nennt ihren Namen und beide Tasten, am Tablet beide Flächen', () => {
  const views = [{ form: true }, { form: true, corner: true }, { gift: 'wasserform' }, { gift: 'steinruf' }, { gift: 'lichtsaat' },
    { gift: 'freiform', freeform: { mode: 'copy' } }, { gift: 'freiform', freeform: { mode: 'place' } }];
  assert.equal(views.length, Object.keys(HAND).length, 'jede Zeile kommt vor');
  for (const v of views) {
    const key = giftView({ ...v, touch: false }), touch = giftView({ ...v, touch: true });
    assert.ok(key.title && key.gift, JSON.stringify(v));
    assert.match(key.keys, /Rechtsklick/); assert.match(key.keys, /Linksklick/);
    assert.doesNotMatch(touch.keys, /klick|[{}]/); assert.doesNotMatch(key.keys, /[{}]/);
    assert.match(touch.keys, /Setzen/); assert.match(touch.keys, /Abbauen/);
  }
  assert.equal(giftView({ gift: 'steinruf' }).title + ' · ' + giftView({ gift: 'steinruf' }).keys, 'Steinruf · Rechtsklick hebt · Linksklick senkt');
  assert.equal(giftView({}), null);
  assert.equal(giftView({ gift: 'freiform', freeform: { mode: 'place', id: 'bp1' } }).id, 'bp1', 'die Kennung der Blaupause bleibt erhalten');
});

// ---------- B25 ----------
const ID = { actorId: 'a', otherId: 'b' };
const empty = () => ({ gesture: {}, ghost: {}, meal: {}, rest: {}, travelAsk: {} });
function table() {
  const inv = I.createInvites(ID), records = empty();
  const ctx = { visible: true, name: 'Tom', records, tick: 0, hour: 12, day: 3, me: [0, 0, 0], other: [2, 0, 0], festival: null, atMarket: false, hasFood: true };
  return {
    inv, records, ctx,
    /** Aktion der Figur by, wie sie als Delta auf diesem Gerät ankommt. */
    did(collection, id, value, by = 'b', extra = {}) {
      if (records[collection]) { if (value) records[collection][id] = value; else delete records[collection][id]; }
      inv.absorb({ cause: { actorId: by }, records: [{ collection, id, value }] }, { records, tick: ctx.tick, ...extra });
    },
    frame: (dt = 0.1, over = {}) => inv.frame(dt, { ...ctx, ...over }),
  };
}

test('B25: Jeder Anlass gibt der anderen ihre Zeile, der eigenen Figur nie', () => {
  const cases = [
    ['gesture', 'b', { kind: 'hug', tick: 0 }, 'Tom möchte dich umarmen. {Bedienung}', 'gesture'],
    ['ghost', '1,2,3', { pos: [1, 2, 3], by: 'b' }, 'Tom schlägt etwas vor. {Bedienung} nimmt es an.', 'accept'],
    ['meal', 'b', { tick: 0, day: 3, table: '1,2,3' }, 'Tom isst gerade. Iss mit!', null],
    ['rest', 'b', { bed: [0, 0, 0], tick: 0 }, 'Tom möchte bis morgen ausruhen.', null],
    ['villageFestival', 'lichterfest', { day: 3 }, 'Tom feiert schon mit. Komm auf den Marktplatz.', null],
    ['travelAsk', 'main', { by: 'b', to: 'tal', tick: 0 }, 'Tom möchte losfahren. {Bedienung} fährt mit.', 'use'],
  ];
  const named = { villageFestival: 'festival', travelAsk: 'travel' };
  assert.equal(cases.length, Object.keys(I.INVITES).length);
  for (const [collection, id, value, text, act] of cases) {
    const over = { festival: 'lichterfest', atBasket: true };
    const t = table();
    t.did(collection, id, value);
    assert.deepEqual(t.frame(0.1, over), { id: named[collection] ?? collection, text, act, fresh: true }, collection);
    assert.equal(t.frame(0.1, over).fresh, false, 'Klang nur einmal');
    const own = table();
    own.did(collection, id === 'b' ? 'a' : id, value.by ? { ...value, by: 'a' } : value, 'a');
    assert.equal(own.frame(0.1, over), null, `${collection}: eigenes Gerät`);
  }
});

test('B25: Die Meldung geht nach zwölf Sekunden oder mit ihrem Anlass, wartet auf freie Sicht, die neuere ersetzt die ältere', () => {
  const t = table();
  t.did('ghost', 'x', { pos: [1, 2, 3], by: 'b' });
  assert.equal(t.frame(60, { visible: false }), null, 'eine offene Tafel verdeckt sie');
  let shown = 0;
  while (t.frame(0.5)) shown += 0.5;
  assert.equal(shown, I.INVITE_TIME);
  t.ctx.tick = 1000;
  t.did('ghost', 'y', { pos: [1, 2, 4], by: 'b' });
  assert.equal(t.frame().id, 'ghost');
  t.did('gesture', 'b', { kind: 'hug', tick: 1000 });
  assert.equal(t.frame().id, 'gesture');
  assert.equal(t.frame(0.1, { other: [11, 0, 0] }), null, 'zu weit für eine Umarmung');
  t.did('gesture', 'b', { kind: 'hug', tick: 1000 });
  assert.equal(t.frame(0.1, { tick: 1101 }), null, 'die Umarmung findet nicht mehr zusammen');
  t.did('gesture', 'b', { kind: 'wave', tick: 1000 });
  assert.equal(t.frame(), null, 'Winken ist keine Einladung');
  t.did('rest', 'b', { bed: [0, 0, 0], tick: 1 });
  assert.equal(t.frame(0.1, { hour: 18 }), null, 'ab 18 Uhr sagt es die Zeile bei der Uhr');
  t.did('rest', 'b', { bed: [0, 0, 0], tick: 1 });
  t.did('rest', 'b', null);
  assert.equal(t.frame(), null, 'wieder aufgestanden');
  t.did('meal', 'b', { tick: 1000, day: 3 });
  assert.equal(t.frame(), null, 'ohne Tisch keine Einladung');
  t.did('meal', 'b', { tick: 1000, day: 3, table: '1,2,3' });
  assert.equal(t.frame(0.1, { hasFood: false }), null, 'ohne Gericht im Gepäck auch nicht');
});

test('B25: Aus der Ferne sagt die Bitte um eine Umarmung, was fehlt, und steht bis zur Umarmung oder bis ihre Zeit um ist', () => {
  const t = table();
  t.did('gesture', 'b', { kind: 'hug', tick: 0 });
  assert.equal(t.inv.ready(), false, 'vor dem ersten Bild');
  assert.equal(t.frame(0.1, { other: [6, 0, 0] }).text, 'Tom möchte dich umarmen. Geh näher hin, dann {Bedienung}.');
  assert.equal(t.inv.ready(), false, 'G kann noch nicht wirken');
  assert.equal(t.frame(0.1, { other: [HUG_DISTANCE, 0, 0] }).text, 'Tom möchte dich umarmen. {Bedienung}');
  assert.equal(t.inv.ready(), true);
  t.did('gesture', 'a', { kind: 'hug', tick: 5 }, 'a');
  assert.equal(t.frame().id, 'gesture', 'die eigene Geste allein beendet sie nicht');
  t.records.gesture.b = { kind: 'hug', tick: 5, with: 'a' };
  assert.equal(t.frame(), null, 'umarmt');
  assert.equal(t.inv.ready(), false);
});

test('B25: Zehn Vorschläge hintereinander geben eine Meldung, der erste gehört B4', () => {
  const t = table();
  let fresh = 0;
  for (let i = 0; i < 10; i++) {
    t.ctx.tick = i * 60;                                  // alle drei Sekunden einer
    t.did('ghost', `g${i}`, { pos: [i, 0, 0], by: 'b' });
    for (let k = 0; k < 30; k++) if (t.frame(0.1)?.fresh) fresh++;
  }
  assert.equal(fresh, 1);
  t.ctx.tick = 9 * 60 + I.GHOST_PAUSE;
  t.did('ghost', 'spaeter', { pos: [0, 0, 5], by: 'b' });
  assert.equal(t.frame().fresh, true, 'nach zehn Sekunden Pause ein neuer Schwung');
  const first = table();
  first.did('ghost', 'g', { pos: [1, 0, 0], by: 'b' }, 'b', { explained: true });
  first.did('ghost', 'h', { pos: [2, 0, 0], by: 'b' });
  assert.equal(first.frame(), null, 'der erste Schwung bleibt bei der Erklärung');
});

test('B25: nächster Vorschlag der anderen und Richtung am Bildrand', () => {
  const records = { ghost: { m: { pos: [0, 0, 1], by: 'a' }, f: { pos: [9, 0, 0], by: 'b' }, n: { pos: [4, 0, 0], by: 'b' } } };
  assert.deepEqual(I.nearestGhost(records, 'b', [0, 0, 0]), [4, 0, 0]);
  assert.equal(I.nearestGhost({ ghost: {} }, 'b', [0, 0, 0]), null);
  const view = { eye: [0, 0, 0], yaw: 0, pitch: 0 };       // Blick nach −z
  const turn = (p) => Math.round(I.edgeTurn(view, p));
  assert.equal(turn([5, 0, -1]), 90); assert.equal(turn([-5, 0, -1]), 270);
  assert.equal(turn([0, 5, -1]), 0); assert.equal(turn([0, -5, -1]), 180);
  assert.equal(turn([2, 1, 5]), 90, 'im Rücken zählt die Seite'); assert.equal(turn([-2, 1, 5]), 270);
  assert.equal(I.edgeTurn(view, [0, 0, -5]), null);
});
