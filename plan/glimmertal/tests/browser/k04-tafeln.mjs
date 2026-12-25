// k04-tafeln.mjs — Glimmertal, Korrekturen B11, B2 und B20 an den echten Tafeln, ein Profil, ohne Partie.
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8104 node plan/glimmertal/tests/browser/k04-tafeln.mjs
//
// Eine leere Seite lädt die Module dieser Arbeitskopie und hängt die Tafeln ein. Die Partie zu zweit prüft k04-partie.mjs.
import { BASE, assertServer, closeAll, launch, openContext, sleep, tally } from '../lib.mjs';
import { withoutPatch } from './k04-hilfen.mjs';

await assertServer();
const t = tally();
const logs = [];
const J = JSON.stringify;
const app = '/assets/js/os/store/apps/glimmer';
const browser = await launch();

async function blank(old = false) {
  const p = await openContext(browser, { width: 1024, height: 720 });
  p.page.setDefaultTimeout(8000);
  if (old) await p.page.route('**/ui/patch.js', withoutPatch);
  await p.page.route(`${BASE}/k04-probe`, (route) => route.fulfill({ contentType: 'text/html', body: `<!doctype html>
    <style>body{margin:0}.glim{position:relative;display:block;width:100vw;height:100dvh}</style><button id="davor">davor</button><main class="glim"></main><button id="danach">danach</button>` }));
  await p.page.goto(`${BASE}/k04-probe`);
  return p;
}
async function part(name, fn, old = false) {
  const p = await blank(old);
  try { await fn(p.page); } catch (err) { t.check(`${name}: Durchlauf ohne Abbruch`, false, err.stack); }
  logs.push(...p.logs);
  await p.close();
}

/** Tagebuch mit einem Stand kurz vor oder nach dem Abspann. window.journal, window.data */
const mountBook = (page) => page.evaluate(async (base) => {
  await import(`${base}/ui/theme.js`);
  const { mountJournal } = await import(`${base}/ui/journal.js`);
  const { STORY_CHAPTERS: chapters, blockTable } = await import(`${base}/content/catalog.js`);
  const { storyView } = await import(`${base}/sim/story.js`);
  const { LORE } = await import(`${base}/content/lore.js`);
  const story = Object.fromEntries(Object.values(chapters).map((c) => [c.id, { step: c.steps.at(-1).id, done: c.steps.slice(0, -1).map((s) => s.id) }]));
  const data = { actorId: 'a', chapters, anchors: [], target: [2, 20, 2], lore: LORE, scenes: [{ id: 'eins', name: 'Erste Szene' }],
    actors: { a: { pos: [1.5, 20, 2.5] }, b: { pos: [4.5, 20, 2.5] } },
    records: { story, ability: { thread: {}, formstab: {}, freiform: {} }, storySettings: { main: { peaceful: true } }, villageReputation: {}, mapMark: {}, blueprint: {} } };
  const view = () => storyView(chapters, { records: data.records, actors: data.actors }, 'a', { anchor: () => [1, 20, 2] });
  window.acts = [];
  const shown = () => ({ ...data, view: view() });
  const journal = mountJournal(document.querySelector('.glim'), { blocks: blockTable(), onAct: (kind, payload) => window.acts.push([kind, payload]),
    onScene: (id) => window.acts.push(['scene', id]) });
  Object.assign(window, { data, journal, openBook: (more) => journal.open({ ...shown(), ...more }), updateBook: () => journal.update(shown()) });
}, app);
const tab = (page, key) => page.click(`[data-key="tab-${key}"]`);

// ---------- B11 ----------
await part('B11', async (page) => {
  await mountBook(page);
  const credits = (on) => page.evaluate((done) => {
    window.data.records.story.finale.done = window.data.records.story.finale.done.filter((id) => id !== 'abspann').concat(done ? ['abspann'] : []);
    window.updateBook();
  }, on);
  const read = () => page.locator('.glim-journal-body').innerText();
  await page.evaluate(() => window.openBook());
  for (const [when, seen] of [['vor', false], ['nach', true]]) {
    await credits(seen);
    await tab(page, 'history');
    const text = await read();
    t.check(`B11 · „Verlauf“ ${when} dem Abspann ohne „null“`, text.includes('Wo waren wir?') && !/null|undefined|false/.test(text) && text.includes('Abspann wiedersehen') === seen, J(text.slice(-60)));
    for (const key of ['chapter', 'map', 'village', 'lore', 'scenes', 'blueprints']) {
      await tab(page, key);
      const other = await read();
      t.check(`B11 · „${key}“ ${when} dem Abspann ohne „null“`, other.length > 10 && !/null|undefined/.test(other));
    }
  }
  await credits(false);
  await page.evaluate(() => { window.journal.close(); window.openBook({ recap: true }); });
  const recap = await read();
  t.check('B11 · „Wo waren wir?“ beim Wiederkommen ohne „null“', recap.includes('Erlebnisse wiederholen') && !recap.includes('null'));
});

// ---------- B2 · Hilfe ----------
await part('B2 · patch', async (page) => {
  const results = await page.evaluate(async (base) => {
    const { patch, runs, keep } = await import(`${base}/ui/patch.js`);
    const { h } = await import('/assets/js/core/util.js');
    const out = [];
    const check = (name, ok, extra = '') => out.push([name, !!ok, String(extra)]);
    const box = document.querySelector('.glim');
    const fresh = () => { const el = h('div'); box.replaceChildren(el); return el; };
    const btn = (id, text = id) => h('button', { type: 'button', dataset: { act: 'item', item: id } }, h('span', text), h('small', `${text}!`));
    const ids = (el) => [...el.children].map((c) => c.dataset.item).join('');

    let el = fresh();
    patch(el, ['a', 'b', 'c'].map((id) => btn(id)));
    const [a, b, c] = el.children;
    const small = b.querySelector('small');
    b.focus();
    patch(el, ['0', 'a', 'b', 'c'].map((id) => btn(id, `${id}2`)));
    check('Einfügen davor: Knöpfe und ihr Inhalt bleiben dieselben, der Text ist neu', el.children[2] === b && b.querySelector('small') === small && small.textContent === 'b2!' && ids(el) === '0abc' && document.activeElement === b);
    patch(el, ['b', 'c'].map((id) => btn(id)));
    check('Entfernen davor', el.children[0] === b && el.children[1] === c && el.children.length === 2 && document.activeElement === b && !a.isConnected);
    let moved = 0;
    const seen = new MutationObserver((list) => { for (const m of list) for (const n of m.removedNodes) if (n === b) moved++; });
    seen.observe(el, { childList: true });
    patch(el, ['c', 'd', 'a', 'b', 'e'].map((id) => btn(id)));
    patch(el, ['b', 'e', 'c', 'a'].map((id) => btn(id)));
    patch(el, ['a', 'e', 'b', 'c'].map((id) => btn(id)));
    for (const m of seen.takeRecords()) for (const n of m.removedNodes) if (n === b) moved++;
    check('Umordnen: Reihenfolge stimmt, das Kind mit dem Fokus wird nie umgehängt', ids(el) === 'aebc' && el.children[2] === b && moved === 0 && document.activeElement === b, `${ids(el)} ${moved}`);
    for (let i = 0; i < 300; i++) {
      const want = 'abcdefgh'.split('').filter(() => Math.random() < 0.6).sort(() => Math.random() - 0.5);
      const keepers = new Map([...el.children].map((n) => [n.dataset.item, n]));
      if (el.children.length) el.children[i % el.children.length].focus();
      const held = document.activeElement;
      patch(el, want.map((id) => btn(id, `${id}${i}`)));
      const right = ids(el) === want.join('') && [...el.children].every((n) => !keepers.has(n.dataset.item) || keepers.get(n.dataset.item) === n) && (!held.isConnected || document.activeElement === held);
      if (!right || i === 299) { check('300 zufällige Folgen: Reihenfolge, Elemente und Fokus stimmen', right, `${i + 1} · ${want.join('')} · ${ids(el)}`); if (!right) break; }
    }

    el = fresh();
    patch(el, [null, false, undefined, true, 'Text ', 3, [h('b', 'x'), [null, h('i', 'y')]]]);
    check('null, false, undefined und true fallen weg, Listen dürfen verschachtelt sein', el.innerHTML === 'Text 3<b>x</b><i>y</i>', el.innerHTML);
    patch(el, []);
    check('leere Liste leert die Fläche', el.childNodes.length === 0);

    const field = (value, placeholder = '') => h('label', 'Name', h('input', { type: 'text', value, placeholder, dataset: { key: 'n' } }));
    patch(el, [field('alt')]);
    const input = el.querySelector('input');
    patch(el, [field('neu')]);
    check('Eingabefeld ohne Fokus übernimmt den neuen Wert', el.querySelector('input') === input && input.value === 'neu');
    input.focus(); input.value = 'Erdbeeren'; input.setSelectionRange(2, 5);
    patch(el, [btn('davor'), field('vom Stand', 'Tipp')]);
    check('mit Fokus bleiben Text, Auswahl und Fokus, Attribute folgen', el.querySelector('input') === input && input.value === 'Erdbeeren' && input.selectionStart === 2 && input.selectionEnd === 5 && document.activeElement === input && input.placeholder === 'Tipp');
    const more = (on, pick) => [h('input', { type: 'checkbox', checked: on, dataset: { key: 'c' } }), h('select', { value: pick, dataset: { key: 's' } }, ['x', 'y', 'z'].map((v) => h('option', { value: v, selected: v === pick }, v)))];
    patch(el, more(false, 'x')); const [box1, sel] = el.children; box1.checked = true; sel.value = 'z';
    patch(el, more(false, 'y'));
    check('Haken und Auswahlliste folgen dem Stand', el.children[0] === box1 && !box1.checked && el.children[1] === sel && sel.value === 'y', sel.value);

    el = fresh();
    const log = [];
    const act = (n, on = true) => { const x = btn('k'); return on ? runs(x, { click: () => log.push(n) }) : x; };
    patch(el, [act(1)]); patch(el, [act(2)]); el.firstChild.click();
    patch(el, [act(3, false)]); el.firstChild.click();
    patch(el, [act(4)]); el.firstChild.click();
    check('es läuft genau einmal der jüngste Handler, ohne Handler keiner', log.join() === '2,4', log.join());
    patch(el, [h('div', h('p', runs(btn('t'), { click: () => log.push('t1') })))]);
    patch(el, [h('div', h('p', runs(btn('t'), { click: () => log.push('t2'), keydown: (e) => log.push(e.key) })))]);
    el.querySelector('button').click(); el.querySelector('button').dispatchEvent(new KeyboardEvent('keydown', { key: 'x' }));
    check('auch tiefer im Baum und für neue Ereignisarten', log.join() === '2,4,t2,x', log.join());

    el = fresh();
    const canvas = h('canvas'); canvas.width = 7; canvas._mark = 1;
    let out1 = 0;
    const frame = (n) => h('div', { dataset: { key: 'f' } }, h('b', String(n)), keep(canvas), n > 1 ? h('i') : null);
    patch(el, [frame(1)]);
    const spy = new MutationObserver((l) => { for (const m of l) out1 += [...m.removedNodes].filter((n) => n === canvas).length; });
    spy.observe(el, { childList: true, subtree: true });
    patch(el, [frame(2)]); patch(el, [frame(3)]); for (const m of spy.takeRecords()) out1 += [...m.removedNodes].filter((n) => n === canvas).length;
    check('festes Element bleibt stehen, mit Inhalt und Attributen', canvas.isConnected && canvas.width === 7 && out1 === 0 && el.querySelectorAll('canvas').length === 1);
    patch(el, [h('section', h('p', keep(canvas)))]);
    check('festes Element zieht in einen neuen Zweig um', canvas.parentNode?.tagName === 'P' && canvas.width === 7);
    const fixed = btn('fest'); el = fresh(); el.append(btn('fest'), fixed);
    patch(el, [fixed, btn('x')]);
    check('ein schon vorhandenes Kind darf selbst übergeben werden', el.firstChild === fixed && el.children.length === 2);

    el = fresh();
    el.style.cssText = 'height:80px;overflow:auto;display:grid';
    const rows = (k) => Array.from({ length: 40 }, (_, i) => btn(`r${i}`, `${i}·${k}`));
    patch(el, rows(0)); el.scrollTop = 300;
    patch(el, rows(1));
    check('Rollstand bleibt', el.scrollTop === 300, el.scrollTop);
    patch(el, [h('svg'), h('span', { html: '<svg viewBox="0 0 2 2"><path d="M0 0h1v1z"/></svg>' })]);
    const path = el.querySelector('path');
    patch(el, [h('svg'), h('span', { html: '<svg viewBox="0 0 4 4"><path d="M0 0h2v2z"/></svg>' })]);
    check('Bildzeichen (SVG) werden angeglichen', el.querySelector('path') === path && path.getAttribute('d') === 'M0 0h2v2z' && path.ownerSVGElement.getAttribute('viewBox') === '0 0 4 4');
    return out;
  }, app);
  for (const [name, ok, extra] of results) t.check(`B2 · patch · ${name}`, ok, ok ? '' : extra);
});

// Gedrückter Knopf: die Geschwister wechseln Anzahl und Reihenfolge, er bleibt stehen
await part('B2 · gedrückt', async (page) => {
  await page.evaluate(async (base) => {
    const { patch, runs } = await import(`${base}/ui/patch.js`);
    const { h } = await import('/assets/js/core/util.js');
    const el = document.querySelector('.glim');
    window.runs = 0;
    window.redraw = () => patch(el, 'abcdef'.split('').filter((id) => id === 'c' || Math.random() < 0.6).sort(() => Math.random() - 0.5).map((id) =>
      runs(h('button', { type: 'button', dataset: { id }, style: { position: 'absolute', left: `${id.charCodeAt(0) * 100 - 9600}px`, top: '40px', width: '80px', height: '60px' } }, h('b', id), h('small', Math.random().toFixed(2))),
        { click: () => { if (id === 'c') window.runs++; } })));
    window.redraw();
  }, app);
  const got = await pressing(page, '[data-id="c"]', 10, 130, true);
  t.check('B2 · patch · der gedrückte Knopf bleibt stehen, während Geschwister kommen, gehen und wechseln', got === 10 && await page.evaluate(() => window.runs) === 10, `${got} von 10`);
});

// ---------- B2 · jede Fläche: Neuzeichnen zwischen Drücken und Loslassen ----------
/** Hängt eine Fläche ein. window.redraw() zeichnet sie mit anderen Zahlen neu, window.hits() zählt, was ankam. */
const SURFACES = {
  Karte: { open: async (page) => { await mountBook(page); await page.evaluate(async (base) => {
    // Kartenmaler im Kleinen, damit auch Markierungen und Klicks auf das Bild da sind
    const { mapGrid } = await import(`${base}/sim/map.js`);
    const { mountJournal } = await import(`${base}/ui/journal.js`);
    const { storyView } = await import(`${base}/sim/story.js`);
    const grid = mapGrid({ min: [-64, 0, -64], max: [64, 48, 64] });
    window.journal.dispose();
    window.journal = mountJournal(document.querySelector('.glim'), { onAct: (...a) => window.acts.push(a),
      map: { grid, image: new ImageData(128, 128), seen: () => null, ready: () => true, update() {}, onChange: () => () => {}, heightAt: () => 21 } });
    window.data.records.mapMark = { m1: { id: 'm1', n: 1, name: 'Bach', pos: [9, 20, 9], by: 'a', tick: 0 } };
    const shown = () => ({ ...window.data, view: storyView(window.data.chapters, { records: window.data.records, actors: window.data.actors }, 'a', { anchor: () => [1, 20, 2] }) });
    window.updateBook = () => window.journal.update(shown());
    let n = 0;
    window.redraw = () => { window.data.actors.b = { pos: [4.5 + (n++ % 9), 20, 2.5] }; window.updateBook(); };
    window.journal.open({ ...shown(), page: 'map' });
  }, app); }, targets: ['[data-key="map-here"]', '[data-key="map-rename-m1"]'] },
  Szenen: { open: async (page) => { await mountBook(page); await page.evaluate(() => {
    let n = 0;
    window.redraw = () => { window.data.scenes = [{ id: 'eins', name: 'Erste Szene' }, ...(n++ % 2 ? [{ id: 'zwei', name: 'Zweite Szene' }] : [])]; window.updateBook(); };
    window.openBook({ page: 'scenes' });
  }); }, targets: ['[data-key="scene-eins"]'] },
  Kapitel: { open: async (page) => { await mountBook(page); await page.evaluate(() => {
    let n = 0;
    window.redraw = () => { window.data.target = [n++, 20, 2]; window.updateBook(); };
    window.openBook();
  }); }, targets: ['[data-key="peaceful"]', '[data-key="formstab"]'] },
  Dorf: { open: (page) => page.evaluate(async (base) => {
    await import(`${base}/ui/theme.js`);
    const { mountVillagePanel } = await import(`${base}/ui/village.js`);
    const { blockTable } = await import(`${base}/content/catalog.js`);
    window.acts = [];
    const panel = mountVillagePanel(document.querySelector('.glim'), { blocks: blockTable(), onAct: (...a) => window.acts.push(a) });
    let n = 0;
    const state = () => ({ coins: 500 + n, items: { 'item.seed.turnip': n }, records: {},
      conversation: { id: 'hedda', name: 'Hedda', role: 'Tischlerin', text: 'Guten Tag', reputation: n, side: { stage: 'locked', title: 'Bank', requiredReputation: n, count: 2 },
        quest: { title: 'Holz', text: 'Bring Holz', stage: 'offer' } },
      shop: { personId: 'hedda', name: 'Laden', greeting: 'Hallo', buy: [{ itemId: 'item.wood', price: 3 }, { itemId: 'item.stone', price: 4 }], sell: [] } });
    window.redraw = () => { n++; panel.update(state()); };
    panel.open(state());
  }, app), targets: ['[data-key="village.talk:"]', '[data-key="village.quest.accept:"]', '[data-key="shop.buy:item.stone"]'] },
  ...Object.fromEntries([['Werkbank', 'openCraft', ['[data-recipe="r2"]', '[data-act="make"]']], ['Kiste', 'openCrate', ['[data-item="item.x"]', '[data-act="put"]']], ['Truhe', 'openChest', ['[data-area="store"]', '[data-act="put"]']]].map(([name, how, targets]) => [name, {
    open: (page) => page.evaluate(async ([base, how]) => {
      await import(`${base}/ui/theme.js`);
      const { mountPanels } = await import(`${base}/ui/panels.js`);
      const { blockTable } = await import(`${base}/content/catalog.js`);
      window.acts = [];
      const items = (id) => ({ id, name: id, kind: 'item', type: 'material', color: [120, 90, 60], sell: 3, buy: 5 });
      const panel = mountPanels(document.querySelector('.glim'), { blocks: blockTable(), items, onAct: (...a) => window.acts.push(a) });
      let n = 0;
      const state = () => ({ pos: [1, 2, 3], station: { id: 's', name: 'Werkbank', pos: [1, 2, 3] }, transferMax: 20, coins: n, catalog: ['item.x'],
        inventory: { items: { 'item.x': 9 + n, ...(n % 2 ? { 'item.y': 1 } : {}) } }, chest: { 'item.x': 1 + n }, shipping: {}, delivery: {}, order: {},
        recipes: ['r1', 'r2', 'r3'].map((id) => ({ id, name: id, station: 's', in: { 'item.x': 2 }, out: { 'item.y': 1 } })) });
      window.redraw = () => { n++; panel.update(state()); };
      panel[how](state());
      document.querySelector(how === 'openCraft' ? '[data-recipe="r1"]' : '[data-item="item.x"]:not([data-area="stored"])').click();
    }, [app, how]), targets, extra: null }])),
  Inventar: { open: (page) => page.evaluate(async (base) => {
    await import(`${base}/ui/theme.js`);
    const { mountInventory, mountHud } = await import(`${base}/ui/hud.js`);
    const { blockTable } = await import(`${base}/content/catalog.js`);
    window.acts = [];
    const hud = mountHud(document.querySelector('.glim'), { blocks: blockTable(), onSlot: (n) => window.acts.push(['slot', n]) });
    const inv = mountInventory(document.querySelector('.glim'), { blocks: blockTable(), onBar: (bar) => window.acts.push(['bar', bar]) });
    let n = 0;
    const state = () => ({ items: { 'block.stone': 5 + n, 'block.dirt': 1 + n }, bar: ['block.stone', n % 2 ? 'block.dirt' : null, null, null, null, null, null, null, null] });
    window.redraw = () => { n++; inv.update(state()); hud.setSlots([{ blockId: 'block.stone', count: n }, { blockId: 'block.dirt', count: n }], 0); };
    window.closeInv = () => inv.close();
    inv.open(state()); window.redraw();
  }, app), targets: ['.glim-inv [data-item="block.dirt"]', '.glim-inv [data-slot="3"]'], after: ['.glim-hud-slot[data-slot="1"]'] },
};
/** Drückt n-mal auf die Mitte, dazwischen zeichnet die Fläche alle 30 ms neu. → so oft kam ein Klick am Ziel an */
async function pressing(page, selector, n = 6, ms = 130, through = false) {
  await page.evaluate(([sel, through]) => {
    window.arrived = 0;
    window.onArrive && removeEventListener('click', window.onArrive, true);
    window.onArrive = (e) => { if (e.target.closest?.(sel)) window.arrived++; if (!through) e.stopPropagation(); };       // nur zählen, die Fläche soll ihren Zustand behalten
    addEventListener('click', window.onArrive, true);
    window.beat = setInterval(window.redraw, 30);
  }, [selector, through]);
  for (let i = 0; i < n; i++) {
    await page.locator(selector).first().scrollIntoViewIfNeeded().catch(() => {});
    const spot = await page.evaluate((sel) => { const e = document.querySelector(sel); const r = (e.querySelector('small, span, b') ?? e).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, selector);
    await page.mouse.move(...spot);
    await page.mouse.down();
    await sleep(ms);
    await page.mouse.up();
    await sleep(20);
  }
  return page.evaluate(() => { clearInterval(window.beat); removeEventListener('click', window.onArrive, true); return window.arrived; });
}
for (const [name, s] of Object.entries(SURFACES)) {
  for (const old of [false, true]) {
    await part(`B2 · ${name}`, async (page) => {
      await s.open(page);
      for (const [i, target] of [...s.targets, ...(s.after ?? [])].entries()) {
        if (i === s.targets.length) await page.evaluate(() => window.closeInv());
        const got = await pressing(page, target);
        t.check(`B2 · ${name} · ${target} ${old ? 'ohne patch (Gegenprobe) gehen Klicks verloren' : 'alle Klicks kommen an'}`, old ? got < 6 : got === 6, `${got} von 6`);
      }
    }, old);
  }
}

// ---------- B2 · Tagebuch im Einzelnen ----------
await part('B2 · Tagebuch', async (page) => {
  await SURFACES.Karte.open(page);
  const input = page.locator('[data-key="map-mark-name"]');
  await page.evaluate(() => { window.beat = setInterval(window.redraw, 40); });
  await page.click('[data-key="map-here"]');
  t.check('B2 · „An meiner Position“ wählt die Stelle, während die andere läuft', await page.locator('.glim-journal-pin[data-kind="spot"]').getAttribute('data-pos') === '1,20,2');
  await page.evaluate(() => { window.data.actors.a = { pos: [7.5, 20, 8.5] }; });
  await sleep(120);
  await page.click('[data-key="map-here"]');
  t.check('B2 · nach dem Laufen gilt die neue eigene Position', await page.locator('.glim-journal-pin[data-kind="spot"]').getAttribute('data-pos') === '7,20,8');
  await input.click();
  await page.evaluate(() => { window.field = document.querySelector('[data-key="map-mark-name"]'); window.canvas = document.querySelector('.glim-journal-frame canvas'); });
  await page.keyboard.type('Erdbeeren', { delay: 60 });
  await input.evaluate((el) => el.setSelectionRange(0, 0));
  await page.keyboard.type('Zwei ', { delay: 60 });
  await sleep(2400);
  const state = await page.evaluate(() => ({ same: window.field === document.querySelector('[data-key="map-mark-name"]'), focus: document.activeElement === window.field, value: window.field.value, caret: window.field.selectionStart,
    canvas: window.canvas === document.querySelector('.glim-journal-frame canvas'), ready: !document.querySelector('[data-key="map-mark"]').disabled }));
  t.check('B2 · das Namensfeld ist nach drei Sekunden dasselbe Element, mit Text, Cursor und Fokus', state.same && state.focus && state.value === 'Zwei Erdbeeren' && state.caret === 5 && state.canvas && state.ready, J(state));
  await page.keyboard.press('Enter');
  t.check('B2 · die Eingabetaste setzt die Markierung und leert das Feld', J(await page.evaluate(() => window.acts.at(-1))) === J(['map.mark', { pos: [7, 20, 8], name: 'Zwei Erdbeeren' }]) && await input.inputValue() === '' && await page.locator('[data-key="map-mark"]').isDisabled());
  // Klick auf das Bild, nachdem sich der Ausschnitt verschoben hat
  await page.evaluate(() => { clearInterval(window.beat); window.data.actors.b = { pos: [55, 20, 50] }; window.updateBook(); });
  const want = await page.evaluate(() => {
    const f = document.querySelector('.glim-journal-frame'); f.scrollIntoView({ block: 'center' }); const r = f.getBoundingClientRect(), [x0, z0, w, d] = f.dataset.view.split(',').map(Number);
    const i = Math.floor(w * 0.75), k = Math.floor(d * 0.6);
    return { at: [r.x + r.width * (i + 0.5) / w, r.y + r.height * (k + 0.5) / d], pos: [x0 + i, 21, z0 + k] };
  });
  await page.mouse.click(...want.at);
  t.check('B2 · ein Klick auf das Bild rechnet mit dem gezeigten Ausschnitt', await page.locator('.glim-journal-pin[data-kind="spot"]').getAttribute('data-pos') === want.pos.join(','), J([want.pos, await page.locator('.glim-journal-pin[data-kind="spot"]').getAttribute('data-pos')]));
  const pins = await page.evaluate(() => { const pick = () => document.querySelector('.glim-journal-frame [data-kind="other"]'); const old = pick(), at = old.style.left; window.data.actors.b = { pos: [30, 20, 10] }; window.updateBook(); return { same: old === pick(), moved: at !== old.style.left, id: old.dataset.id }; });
  t.check('B2 · der Figurenpunkt verschiebt sich nur', pins.same && pins.moved && pins.id === 'b', J(pins));
  // Umbenennen: zwei Markierungen, richtige Kennung
  await page.evaluate(() => { window.data.records.mapMark.m2 = { id: 'm2', n: 2, name: 'Turm', pos: [3, 20, 3], by: 'b', tick: 0 }; window.updateBook(); });
  await page.click('[data-key="map-rename-m2"]');
  await page.fill('[data-key="map-rename-name"]', 'Hoher Turm');
  await page.keyboard.press('Enter');
  t.check('B2 · Umbenennen trifft die richtige Markierung', J(await page.evaluate(() => window.acts.at(-1))) === J(['map.rename', { id: 'm2', name: 'Hoher Turm' }]), J(await page.evaluate(() => window.acts.at(-1))));
  await page.click('[data-key="map-remove-m1"]');
  await page.evaluate(() => { delete window.data.records.mapMark.m2; window.updateBook(); });
  await page.click('[data-key="map-remove-yes"]');
  t.check('B2 · Entfernen ebenso', J(await page.evaluate(() => window.acts.at(-1))) === J(['map.unmark', { id: 'm1' }]));
  // Verlauf: Aufklappen hält über Neuzeichnen
  await tab(page, 'history');
  const open = () => page.evaluate(() => [...document.querySelectorAll('.glim-journal details')].filter((d) => d.open).map((d) => d.dataset.id).join());
  const id = await page.evaluate(() => document.querySelectorAll('.glim-journal details')[1].dataset.id);
  await page.click(`[data-key="history-${id}"]`);
  await page.evaluate(() => { const first = document.querySelector('.glim-journal details').dataset.id; delete window.data.records.story[first]; window.updateBook(); });
  const kept = await open();
  await page.click(`[data-key="history-${id}"]`);
  await page.evaluate(() => { window.data.records.story.finale.done = window.data.records.story.finale.done.filter((x) => x !== 'abspann'); window.updateBook(); });
  t.check('B2 · „Verlauf“: ein aufgeklapptes Kapitel bleibt offen, ein zugeklapptes zu', kept === id && await open() === '', J([id, kept, await open()]));
  await page.evaluate(() => { window.data.records.blueprint = { bp1: { id: 'bp1', name: 'Haus', size: [1, 1, 1], cells: [[0, 0, 0, 'block.stone']] } }; window.updateBook(); });
  await tab(page, 'blueprints');
  await page.click('[data-key="bp-delete-bp1"]');
  await page.click('[data-key="bp-keep-bp1"]');
  await page.click('[data-key="bp-delete-bp1"]');
  await page.click('[data-key="bp-remove-bp1"]');
  t.check('B2 · Blaupause: Rückfrage und Löschen', J(await page.evaluate(() => window.acts.at(-1))) === J(['blueprint.remove', { id: 'bp1' }]));
});

// ---------- B20 ----------
/** 60-mal Tab, 60-mal Umschalt+Tab. → { away: so oft lag der Fokus außerhalb, stops: Zahl der Stationen } */
async function tabs(page, root) {
  const seen = new Set();
  let away = 0;
  for (const press of ['Tab', 'Shift+Tab']) {
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press(press);
      const at = await page.evaluate((sel) => { const box = document.querySelector(sel), n = document.activeElement; return box.contains(n) && n !== box ? [...box.querySelectorAll('*')].indexOf(n) : -1; }, root);
      if (at < 0) away++; else seen.add(at);
    }
  }
  return { away, stops: seen.size };
}
for (const [name, root] of [['Inventar', '.glim-inv'], ['Werkbank', '.glim-pan'], ['Kiste', '.glim-pan'], ['Truhe', '.glim-pan'], ['Dorf', '.glim-village'], ['Karte', '.glim-journal'], ['Kapitel', '.glim-journal'], ['Szenen', '.glim-journal']]) {
  await part(`B20 · ${name}`, async (page) => {
    await SURFACES[name].open(page);
    const r = await tabs(page, root);
    t.check(`B20 · ${name}: 60-mal Tab und 60-mal Umschalt+Tab bleiben in der Tafel`, r.away === 0 && r.stops > 2, J(r));
    if (name === 'Karte') for (const key of ['history', 'village', 'lore', 'blueprints']) {
      await tab(page, key);
      const more = await tabs(page, root);
      t.check(`B20 · Tagebuch „${key}“ ebenso`, more.away === 0 && more.stops > 2, J(more));
    }
    if (name === 'Inventar') {
      await page.evaluate(() => document.activeElement.blur());
      await page.keyboard.press('Tab');
      t.check('B20 · ohne Fokus holt Tab ihn in die Tafel zurück', await page.evaluate(() => document.activeElement === document.querySelector('.glim-inv button')));
    }
  });
}
await part('B20 · Gesten und Figur', async (page) => {
  await page.evaluate(async (base) => {
    await import(`${base}/ui/theme.js`);
    const { mountGestureWheel, mountAvatar } = await import(`${base}/ui/avatar.js`);
    const root = document.querySelector('.glim');
    window.wheel = mountGestureWheel(root);
    window.dress = () => mountAvatar(root, { slot: 0 });
    window.wheel.open();
  }, app);
  const wheel = await tabs(page, '.glim-wheel');
  t.check('B20 · Gestenrad ebenso', wheel.away === 0 && wheel.stops > 2, J(wheel));
  await page.evaluate(() => { window.wheel.close(); window.dress(); });
  const dress = await tabs(page, '.glim-av');
  t.check('B20 · Figuren-Editor ebenso', dress.away === 0 && dress.stops > 2, J(dress));
});

const failed = t.done(logs);
await closeAll(browser);
process.exit(failed ? 1 : 0);
