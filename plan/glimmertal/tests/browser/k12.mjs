// k12.mjs — Glimmertal, Korrekturen G13, B13, B19 und G12 in echten Partien zu zweit (Computer, Tablet und Handy). G20 prüft unit/k12.test.mjs.
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8112 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k12.mjs [weg] [nah] [kompass] [friedlich] [dorf]
import fs from 'node:fs';
import path from 'node:path';
import { BASE, WHERE, answerFigure, assertServer, closeAll, devApp, launch, mod, openContext, runDir, sleep, tally } from '../lib.mjs';
import { WIN, connect, dbg, loaded, stateIs, until, way } from './1i-licht-mess.mjs';
import { ORDER, atStart, movedWorld } from '../fixtures/ausgewichen.mjs';
import { open } from '../szenen/welt.mjs';

const { encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { FRIEND_UNLOCKS } = await import(mod('glimmer/content/people/unlocks.js'));
const { newWorld } = await import(mod('glimmer/state.js'));
const { STORY_CHAPTERS, WORLD, storyWorld } = await import(mod('glimmer/content/catalog.js'));
const { SIDE_STORIES } = await import(mod('glimmer/content/people/index.js'));
const { tickAt } = await import(mod('glimmer/sim/clock.js'));

await assertServer();
const want = process.argv.slice(2);
const on = (name) => !want.length || want.includes(name);
const run = runDir('k12');
const t = tally();
const logs = [];
const J = JSON.stringify;
const browser = await launch();
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 82 });
const key = (p, code) => p.page.keyboard.press(code).then(() => sleep(300));
const both = (pair, fn) => Promise.all(pair.map(fn));
const read = (p, fn, arg) => p.page.evaluate(([src, w, a]) => new Function('root', 'arg', `return (${src})(root, arg)`)(document.querySelector(`${w} .glim`), a), [String(fn), WIN, arg]);
const book = async (p, tab) => {
  if (!await p.page.locator(`${WIN} [data-view="journal"][data-open="true"]`).count()) {
    if (p.touch) await p.page.locator(`${WIN} .glim-hud-journal`).tap(); else await key(p, 'KeyJ');
  }
  await p.page.locator(`${WIN} [data-key="tab-${tab}"]`).click();
  await sleep(300);
};
const shut = (p) => p.page.locator(`${WIN} .glim-journal [data-key="close"]`).click();

const fresh = () => newWorld({ generator: WORLD.storyGenerator, bounds: WORLD.bounds, ...storyWorld(), seed: 5, name: 'k12' });
/** Stellt beide Figuren auf freie Zellen um eine Zelle. */
function put(state, cell) {
  const w = open(state), free = [];
  for (let r = 0; r < 4 && free.length < 2; r++) for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) {
    const [cx, cy, cz] = [cell[0] + x, cell[1], cell[2] + z];
    if (Math.max(Math.abs(x), Math.abs(z)) !== r || free.length > 1) continue;
    if (w.world.getBlock(cx, cy, cz) === 'block.air' && w.world.getBlock(cx, cy + 1, cz) === 'block.air' && w.world.getBlock(cx, cy - 1, cz) !== 'block.air') free.push([cx + 0.5, cy, cz + 0.5]);
  }
  w.ids.forEach((id, i) => { state.actors[id].pos = free[i]; });
  return state;
}
const anchorOf = (state, place, id) => open(state).anchor(place, id);

async function match(world, small = false) {
  const A = await openContext(browser, { width: 1440, height: 900, tag: 'A: ' });
  const B = await openContext(browser, { ...(small ? { width: 390, height: 844 } : { width: 820, height: 1180 }), hasTouch: true, tag: 'B: ' });
  B.touch = true;
  await both([A, B], (p) => devApp(p.page));
  for (const p of [A, B]) { p.page.setDefaultTimeout(15000); await stateIs(p, 'menu'); }
  await A.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: 'k12.world', mimeType: 'application/json', buffer: Buffer.from(encodeWorld(world)) });
  await A.page.locator(`${WIN} .glim-world [data-act="open-world"]`).first().click({ timeout: 30000 });
  await answerFigure(A.page);                          // Welt aus einer Datei (S6): Figur 1
  await B.page.click(way('join'));
  if (!(await connect(A, B)).ok) throw new Error('keine gemeinsame Partie');
  await loaded(A); await loaded(B);
  return [A, B];
}
async function part(name, make, fn, small = false) {
  if (!on(name)) return;
  let pair = [];
  try { pair = await match(make(), small); await fn(...pair); } catch (err) {
    t.check(`${name}: Durchlauf ohne Abbruch`, false, err.stack);
    for (const [i, p] of pair.entries()) await shot(p, `abbruch-${name}-${'ab'[i]}`).catch(() => {});
  }
  for (const p of pair) { logs.push(...p.logs); await p.close(); }
}

// ---------- G13 ----------
const wayText = (p) => read(p, (root) => { const e = root.querySelector('[data-glim-way]'); return e && !e.hidden && e.getClientRects().length ? e.textContent : ''; });
/** Lage der Zielnadel zur eigenen im Bild der Karte, dazu Legende */
const onMap = (p) => read(p, (root) => {
  const at = (kind) => { const r = root.querySelector(`.glim-journal-map [data-kind="${kind}"]`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const [a, b] = [at('self'), at('goal')], row = root.querySelector('.glim-journal-legend [data-kind="goal"]');
  return { right: b[0] - a[0], down: b[1] - a[1], text: row.querySelector('b').textContent, small: row.querySelector('small').textContent };
});
const windOf = ({ right, down }) => {
  const steep = Math.tan(Math.PI / 8);
  const s = (down < -Math.abs(right) * steep ? 'Nord' : down > Math.abs(right) * steep ? 'Süd' : '') + (right > Math.abs(down) * steep ? 'ost' : right < -Math.abs(down) * steep ? 'west' : '');
  return `${s[0].toUpperCase()}${s.slice(1)}en`;
};
const starts = (base, chapters) => chapters.map((id) => [id, () => atStart(base(), id)]);
for (const [kind, list] of [['ausgewichen', starts(movedWorld, ['altwald', 'kammgebirge', 'finale'])], ['neu', starts(fresh, ['spiegelsee', 'daemmermoor'])]]) {
  for (const [id, make] of list) await part('weg', () => { const s = make(); return put(s, anchorOf(s, 'weidenhang', 'door')); }, async (A, B) => {
    // Sonst zeigten alle fünf Wege unbemerkt nach Lindhain (Auftakt, Korrekturen G4)
    const goal = await dbg(A, (d) => [d.step()?.chapterId, d.step()?.id]);
    t.check(`G13 · ${kind} · ${id}: Der Weg führt in die Gegend des Kapitels, nicht ins Dorf`, J(goal) === J([id, 'start']) && STORY_CHAPTERS[id].steps.find((s) => s.id === 'start').mark.placeId !== 'lindhain', J(goal));
    for (const p of [A, B]) {
      const who = p === A ? 'Computer' : 'Tablet';
      await until(p, () => !document.querySelector('.win[data-app="glimmer"] [data-glim-way]')?.hidden);
      const text = await wayText(p);
      await book(p, 'map');
      const map = await onMap(p);
      t.check(`G13 · ${kind} · ${id} · ${who}: Schrittanzeige, Legende und Kartenbild nennen dieselbe Richtung`, /^\d+ Blöcke Richtung /.test(text) && text === map.text && text.endsWith(windOf(map)), J({ text, ...map }));
      if (id === 'kammgebirge') await shot(p, `karte-${who.toLowerCase()}`);
      await shut(p);
    }
    if (id !== 'spiegelsee') return;
    await shot(A, 'schritt-computer'); await shot(B, 'schritt-tablet');
    t.check('G13 · Die Zeile steht außerhalb der vorgelesenen Fläche, der Schritttext darin', await read(A, (root) => {
      const w = root.querySelector('[data-glim-way]');
      return !w.closest('[aria-live], [role="status"]') && !!w.closest('[data-glim-step]') && !!root.querySelector('.glim-hud-step-text').closest('[aria-live="polite"]');
    }));
    await read(A, (root) => { window.__at = []; new MutationObserver((l) => { if (l.length) window.__at.push(performance.now()); }).observe(root.querySelector('[data-glim-way]'), { childList: true, characterData: true, subtree: true, attributes: true }); });
    await dbg(A, (d) => { window.__turn = setInterval(() => d.look((performance.now() / 900) % 6.28, 0), 30); d.move(0, 1); });
    await sleep(6000);
    await dbg(A, (d) => { clearInterval(window.__turn); d.move(0, 0); });
    const at = await A.page.evaluate(() => window.__at);
    const gaps = at.slice(1).map((v, i) => v - at[i]);
    t.check('G13 · Beim Laufen wechselt die Zeile höchstens zweimal je Sekunde', at.length > 1 && Math.min(...gaps) > 480, `${at.length} Wechsel in 6 s, kleinster Abstand ${Math.round(Math.min(...gaps))} ms`);
  });
}
await part('nah', () => { const s = atStart(fresh(), 'altwald'); return put(s, anchorOf(s, 'altwald', 'story-stein')); }, async (A, B) => {
  await sleep(1200);
  t.check('G13 · Am Ziel verschwindet die Zeile auf beiden Geräten, der Schritt bleibt', (await both([A, B], wayText)).every((s) => s === '') && (await both([A, B], (p) => p.page.locator(`${WIN} [data-glim-step]:visible`).count())).every((n) => n === 1));
});

// ---------- B13 ----------
await part('kompass', () => { const s = atStart(fresh(), 'spiegelsee'); return put(s, anchorOf(s, 'weidenhang', 'door')); }, async (A, B) => {
  const NAMES = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];
  const state = (p) => read(p, (root) => { const e = root.querySelector('[data-glim-compass]'); return { look: e.querySelector('b').textContent, turn: Number(e.dataset.turn), label: e.getAttribute('aria-label'), shown: e.getClientRects().length > 0, needle: e.querySelector('svg').style.transform }; });
  for (const p of [A, B]) {
    const who = p === A ? 'Computer' : 'Tablet', seen = [];
    for (let i = 0; i < 8; i++) { await dbg(p, (d, yaw) => d.look(yaw, 0), -i * Math.PI / 4); await sleep(150); seen.push(await state(p)); }
    t.check(`B13 · ${who}: Der Kompass zeigt alle acht Richtungen, die Nadel dreht nach Norden zurück`, seen.every((s, i) => s.shown && s.look === NAMES[i] && s.turn === i * 45 && s.needle === `rotate(${i ? -i * 45 : 0}deg)`), J(seen.map((s) => s.look)));
    await dbg(p, (d) => d.look(-Math.PI / 2, 0));
    await sleep(200);
    await shot(p, `osten-${who.toLowerCase()}`);
    const row = await read(p, (root) => ['.glim-hud-clock', '.glim-hud-compass', '.glim-hud-date'].map((s) => { const r = root.querySelector(s).getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width)]; }));
    t.check(`B13 · ${who}: Der Kompass steht in der Zeile mit der Uhr`, row[0][1] === row[1][1], J(row));
    await book(p, 'map');
    await shot(p, `osten-karte-${who.toLowerCase()}`);
    const pin = await read(p, (root) => { const e = root.querySelector('.glim-journal-map [data-kind="self"]'); return { turn: getComputedStyle(e).getPropertyValue('--turn'), arrow: getComputedStyle(e, '::before').transform, clip: getComputedStyle(e, '::before').clipPath.startsWith('polygon'), other: getComputedStyle(root.querySelector('.glim-journal-map [data-kind="other"]'), '::before').content }; });
    const m = pin.arrow.match(/-?[\d.e-]+/g).map(Number);
    t.check(`B13 · ${who}: Blick nach Osten, der Pfeil auf der Karte zeigt nach rechts, die andere bleibt ein Punkt`, pin.turn === '90deg' && Math.round(-m[2]) === 1 && Math.round(-m[3]) === 0 && pin.clip && pin.other === 'none', J(pin));
    const rows = await read(p, (root) => [...root.querySelectorAll('.glim-journal-legend li')].map((li) => [li.dataset.kind, li.querySelector('b')?.textContent ?? null, li.querySelector('small').textContent]));
    t.check(`B13 · ${who}: Jeder Ort und das Ziel tragen Richtung und dahinter die Koordinaten`, rows.length > 6 && rows.every(([k, way2, c]) => (k === 'self' ? way2 === null : /Blöcke Richtung|Hier bei dir/.test(way2)) && / \/ /.test(c)), J(rows.slice(0, 3)));
    t.check(`B13 · ${who}: Die Legende läuft nicht über`, await read(p, (root) => { const b = root.querySelector('.glim-journal-body'); return b.scrollWidth <= b.clientWidth; }));
    await shut(p);
  }
  await read(A, (root) => { window.__n = 0; new MutationObserver((l) => { window.__n += l.length; }).observe(root.querySelector('[data-glim-compass]'), { childList: true, characterData: true, subtree: true, attributes: true }); });
  for (let i = 0; i < 30; i++) { await dbg(A, (d, yaw) => d.look(yaw, 0), -(90 + 2 * Math.sin(i)) * Math.PI / 180); await sleep(20); }
  const still = await A.page.evaluate(() => window.__n);
  await dbg(A, (d) => d.look(-96 * Math.PI / 180, 0)); await sleep(150);
  t.check('B13 · Innerhalb von 5 Grad ändert sich nichts am DOM, darüber schon', still === 0 && await A.page.evaluate(() => window.__n) > 0, `${still} Änderungen`);
});

// ---------- B19 ----------
await part('friedlich', () => atStart(fresh(), 'spiegelsee'), async (A, B) => {
  const shown = (p) => read(p, (root) => { const e = root.querySelector('[data-key="peaceful"]'); return `${e.textContent}|${e.getAttribute('role')}|${e.getAttribute('aria-checked')}`; });
  await both([A, B], (p) => book(p, 'chapter'));
  const start = await both([A, B], shown), first = start[0].startsWith('Friedlich: an');
  for (const [p, value] of [[A, !first], [B, first]]) {
    await p.page.locator(`${WIN} [data-key="peaceful"]`)[p.touch ? 'tap' : 'click']();
    const wish = `Friedlich: ${value ? 'an' : 'aus'}|switch|${value}`;
    await both([A, B], (q) => until(q, (d, w) => { const e = document.querySelector('.win[data-app="glimmer"] [data-key="peaceful"]'); return e.textContent === w; }, wish.split('|')[0]));
    const now = await both([A, B], shown);
    t.check(`B19 · ${p === A ? 'Computer' : 'Handy'} schaltet um, der Text wechselt auf beiden Geräten`, now.every((s) => s === wish), J({ start, now }));
  }
  t.check('B19 · Die Wirkung steht unter dem Schalter', await read(B, (root) => root.querySelector('.glim-journal-body').innerText.includes('Gilt für euch beide. Nachts kommen keine Schatten und keine Wesen, und Wächter löst ihr mit einem Rätsel statt mit Schlägen. Ihr könnt jederzeit wechseln.')));
  await B.page.locator(`${WIN} [data-key="peaceful"]`).scrollIntoViewIfNeeded();
  await shot(B, 'friedlich-handy');
}, true);

// ---------- B19, G12 ----------
await part('dorf', () => {
  const s = atStart(fresh(), 'folgejahr');
  s.records.story.folgejahr = { step: 'geschichten', done: ['jahr'] };
  s.clock.tick = tickAt(4, 9);
  for (const k of ['calendar', 'farmday', 'tradeday']) s.records[k] = { main: { day: 4 } };
  s.records.villageReputation = Object.fromEntries(SIDE_STORIES.map(({ personId }) => [personId, { value: personId === 'brannik' ? 2 : 6 }]));
  s.records.sideStory = { hedda: { step: 'holz', done: ['chronik'] }, lotte: { step: 'tragen', done: ['teig', 'mehl'] },
    ...Object.fromEntries(['pim', 'selma'].map((id) => { const x = SIDE_STORIES.find((q) => q.personId === id); return [id, { step: 'frei', done: x.steps.map((q) => q.id), reward: { ...x.reward, by: Object.keys(s.actors)[0], day: 3 } }]; })) };
  return s;
}, async (A, B) => {
  for (const p of [A, B]) {
    const who = p === A ? 'Computer' : 'Handy';
    await book(p, 'village');
    const got = await read(p, (root) => {
      const body = root.querySelector('.glim-journal-body'), box = body.getBoundingClientRect(), small = [...body.querySelectorAll('.glim-journal-people .glim-journal-unlocks small')];
      return { width: innerWidth, head: body.innerText.includes('Geschichten: 2 von 12 erzählt'), rows: [...body.querySelectorAll('[data-id="stories"] li')].map((e) => e.innerText), over: body.scrollWidth - body.clientWidth,
        small: small.length, fine: small.every((e) => { const r = e.getBoundingClientRect(); return e.textContent.length > 10 && r.height > 10 && r.left >= box.left && r.right <= box.right && e.scrollWidth <= e.clientWidth; }), titles: body.querySelectorAll('[title]').length };
    });
    t.check(`B19 · ${who}: Alle ${FRIEND_UNLOCKS.length} Erklärsätze stehen lesbar im Reiter „Dorf“, ohne Mauszeiger-Tipp`, got.small === FRIEND_UNLOCKS.length && got.fine && got.titles === 0 && got.over <= 0, J({ ...got, rows: undefined }));
    t.check(`G12 · ${who}: Übersicht mit offenen Geschichten oben`, got.head && got.rows.length === 12 && got.rows.includes('Hedda · Eine Tafel am Rathaus · Schritt 2 von 3 · braucht 6 × Holzplanke')
      && got.rows.includes('Lotte · Ein Brot für alle · Schritt 3 von 3 · kommt beide') && got.rows.includes('Brannik · Eine Klinge, die leuchtet · noch 2 Herzen')
      && got.rows.includes('Fabius · Ein Licht für den Wagen · Schritt 1 von 2 · wieder da am 8. Frühling') && got.rows.slice(-2).every((r) => r.endsWith('erzählt')), J(got.rows));
    await shot(p, `dorf-${who.toLowerCase()}`);
    if (p === B) { await read(p, (root) => { root.querySelector('.glim-journal-people').scrollIntoView(); }); await shot(p, 'dorf-bewohner-handy'); }
  }
}, true);

const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `Adresse ${BASE} · ${WHERE} · Node ${process.version} · Chromium ${browser.version()} · ${new Date().toISOString()}\n\n${t.lines.join('\n')}\n`);
await closeAll(browser);
console.log(`Belege: berichte/k12/${run.id}/`);
process.exit(failed ? 1 : 0);
