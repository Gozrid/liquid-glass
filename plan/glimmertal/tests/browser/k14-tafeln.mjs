// k14-tafeln.mjs — Glimmertal, Korrekturen H3, B14 und N10 (Meldung) an den echten Tafeln, ein Profil, ohne Partie.
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8114 node plan/glimmertal/tests/browser/k14-tafeln.mjs
//
// Eine leere Seite lädt die Module dieser Arbeitskopie und hängt die Tafeln ein. Die Partie zu zweit prüft k14.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { BASE, assertServer, closeAll, launch, openContext, runDir, tally } from '../lib.mjs';

await assertServer();
const run = runDir('k14', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally(), J = JSON.stringify, logs = [];
const app = '/assets/js/os/store/apps/glimmer';
const browser = await launch();
const SIZES = { computer: { width: 1024, height: 720 }, tablet: { width: 1180, height: 820, touch: true }, 'tablet-hoch': { width: 820, height: 1180, touch: true }, handy: { width: 390, height: 780, touch: true } };
const FIND = '[data-field="search"]';

/** Abgeschnittene oder herausragende Texte der offenen Tafel. */
const clipped = (page) => page.evaluate(() => {
  const root = document.querySelector('[data-glim-ui][data-open="true"]'), box = root.firstElementChild.getBoundingClientRect(), bad = [];
  for (const n of root.querySelectorAll('button, p, small, h2, h3, b, input')) {
    const r = n.getBoundingClientRect();
    if (!r.width) continue;
    if (r.left < box.left - 1 || r.right > box.right + 1 || (n.tagName !== 'INPUT' && n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).display !== 'inline')) bad.push(n.textContent.slice(0, 40));
    if (n.tagName === 'BUTTON' && (n.offsetWidth < 44 || n.offsetHeight < 44)) bad.push(`klein: ${n.textContent}`);
  }
  return bad;
});

for (const [name, { touch, ...size }] of Object.entries(SIZES)) {
  t.note(`--- ${name}`);
  const p = await openContext(browser, { ...size, ...(touch ? { hasTouch: true } : {}) });
  const { page } = p;
  page.setDefaultTimeout(8000);
  const shot = (what) => page.screenshot({ path: path.join(run.dir, `${what}-${name}.jpg`), type: 'jpeg', quality: 72 });
  const tap = (sel) => (touch ? page.tap(sel) : page.click(sel));
  try {
    await page.route(`${BASE}/k14-probe`, (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:0;background:#4a7a55}.glim{position:relative;display:block;width:100vw;height:100dvh}</style><main class="glim"></main>' }));
    await page.goto(`${BASE}/k14-probe`);
    await page.evaluate(async (base) => {
      await import(`${base}/ui/theme.js`);
      const { mountPanels } = await import(`${base}/ui/panels.js`);
      const { mountInventory } = await import(`${base}/ui/hud.js`);
      const { infoLine } = await import(`${base}/ui/item-info.js`);
      const { blockTable } = await import(`${base}/content/catalog.js`);
      const { RECIPES } = await import(`${base}/content/recipes.js`);
      const { ITEMS } = await import(`${base}/content/items.js`);
      const el = document.querySelector('.glim'), blocks = blockTable();
      window.acts = [];
      window.panels = mountPanels(el, { blocks, onAct: (k, v) => window.acts.push([k, v]) });
      window.inventory = mountInventory(el, { blocks, onBar: (b) => window.acts.push(['bar', b]), onUse: () => {}, info: (id) => infoLine(id, { day: 9, records: {}, stalls: 3 }) });
      window.craft = (items) => window.panels.openCraft({ station: { id: 'workbench', name: 'Werkbank', pos: [1, 2, 3] }, inventory: { items }, day: 9, records: {},
        recipes: RECIPES.filter((r) => !r.station || r.station === 'workbench') });
      window.order = (day) => window.panels.openCrate({ pos: [1, 2, 3], inventory: { items: {} }, shipping: {}, order: {}, coins: 60, day, records: {}, catalog: ITEMS.filter((i) => i.buy > 0 && i.kind === 'seed').map((i) => i.id) });
      window.bag = Object.fromEntries(ITEMS.filter((_, i) => i % 5 === 0).map((i) => [i.id, 3]).concat([['item.crop.carrot', 4], ['item.seed.carrot', 6], ['item.food.carrot_soup', 2], ['block.plank', 10]]));
    }, app);

    // Bestellliste (H3)
    await page.evaluate(() => window.order(13));
    await tap('[data-act="tab"][data-tab="order"]');
    await tap('[data-list="goods"] button, [data-id="goods"] button');
    const goods = await page.evaluate(() => ({ now: document.querySelectorAll('[data-id="goods"] button').length, wait: document.querySelectorAll('[data-id="wait"] button.is-locked').length, waitAll: document.querySelectorAll('[data-id="wait"] button').length }));
    t.check('Bestellliste: Wachsendes oben, der Rest abgeblendet und wählbar', goods.now > 0 && goods.wait > 3 && goods.wait === goods.waitAll, J(goods));
    let bad = await clipped(page);
    t.check('Bestellliste ohne abgeschnittenen Text', !bad.length, J(bad));
    await shot('bestellen');
    await page.evaluate(() => window.panels.close());

    // Werkbank (B14)
    await page.evaluate(() => window.craft({ 'block.plank': 10 }));
    const view = () => page.evaluate(() => { const r = document.querySelector('[data-view="craft"]'); return { ready: r.dataset.ready, group: r.dataset.group, ids: [...r.querySelectorAll('[data-act="recipe"]')].map((b) => b.dataset.recipe),
      locked: r.querySelectorAll('[data-act="recipe"].is-locked').length, count: Number(r.querySelector('[data-act="ready"] small')?.textContent), focus: document.activeElement?.tagName ?? '' }; });
    const all = await view();
    t.check('beim Öffnen ist „Herstellbar“ aus und das Suchfeld ohne Fokus', all.ready === 'false' && all.focus !== 'INPUT' && all.locked > 0, J({ ...all, ids: all.ids.length }));
    await shot('werkbank');
    await tap('[data-act="ready"]');
    const goes = await view();
    t.check('zehn Planken: „Herstellbar“ zeigt nur Passendes, die Zahl stimmt', goes.ids.length > 0 && goes.locked === 0 && goes.ids.length === goes.count && goes.ids.length === all.ids.length - all.locked, J(goes));
    await tap('[data-act="group"][data-group="furniture"]');
    const both = await view();
    t.check('mit einer Gruppe verbunden', both.ready === 'true' && both.group === 'furniture' && both.ids.every((id) => goes.ids.includes(id)) && both.ids.length === both.count, J(both));
    await shot('herstellbar');
    await tap('[data-act="group"][data-group="all"]');
    const back = await view();
    t.check('„Alle“ nimmt beides zurück', back.ready === 'false' && back.group === 'all' && back.ids.length === all.ids.length);
    await tap(FIND);
    await page.keyboard.type('plank 1+-e');
    const typed = await page.evaluate(() => ({ value: document.querySelector('[data-field="search"]').value, open: window.panels.isOpen(), focus: document.activeElement.dataset.field, text: document.querySelector('.glim-pan-empty')?.textContent }));
    t.check('Ziffern, +, − und E sind im Suchfeld Text, die Tafel bleibt offen', typed.value === 'plank 1+-e' && typed.open && typed.focus === 'search' && typed.text === 'Nichts gefunden.', J(typed));
    await page.fill(FIND, 'PLANK');
    const planks = await view();
    t.check('die Suche trifft Ergebnis und Zutat', planks.ids.includes('recipe.plank') && planks.ids.includes('recipe.workbench') && planks.ids.length < all.ids.length, J(planks.ids.length));
    bad = await clipped(page);
    t.check('Werkbank ohne abgeschnittenen Text', !bad.length, J(bad));
    await page.evaluate(() => { window.craft({}); });
    await page.evaluate(() => window.panels.update({ inventory: { items: {} } }));
    await page.evaluate(() => { document.activeElement?.blur(); });
    await tap('[data-act="ready"]');
    t.check('ohne Material steht der Satz da', (await page.textContent('.glim-pan-empty')) === 'Dafür fehlt noch Material. Unter „Alle“ siehst du, was du brauchst.');
    await page.evaluate(() => window.panels.say('Einen Moment, die Verbindung kommt nicht nach.'));
    const said = await page.evaluate(() => { const n = document.querySelector('[data-say]'), r = n.getBoundingClientRect(), hit = document.elementFromPoint(r.left + 4, r.top + r.height / 2); return { text: n.textContent, front: n === hit, h: Math.round(r.height) }; });
    t.check('die Meldung bei voller Schlange steht sichtbar vor der Tafel', said.front && said.text.startsWith('Einen Moment'), J(said));
    await tap('[data-act="group"][data-group="all"]');
    t.check('nach der nächsten Betätigung ist sie weg', await page.locator('[data-say]').count() === 0);
    await page.keyboard.press('Escape');
    t.check('Esc schließt', !await page.evaluate(() => window.panels.isOpen()));

    // Inventar (B14)
    await page.evaluate(() => window.inventory.open({ items: window.bag }));
    t.check('Inventar: Suchfeld da, ohne Fokus', await page.locator(FIND).isVisible() && await page.evaluate(() => document.activeElement.tagName !== 'INPUT'));
    await tap(FIND);
    await page.keyboard.type('mohre');
    const found = await page.locator('.glim-inv-items .glim-inv-name').allInnerTexts();
    t.check('„mohre“ findet Möhren', found.length >= 2 && found.every((x) => /Möhre/.test(x)), J(found));
    await tap('.glim-inv-items [data-item="item.crop.carrot"]');
    const says = await page.textContent('.glim-inv-info');
    t.check('Möhre: Zutat und Verkauf', /^Zutat für .+ · Verkauf: \d+ Münzen$/.test(says), says);
    await shot('inventar');
    await tap(FIND);
    await page.keyboard.press('e'); await page.keyboard.press('3');
    t.check('E und Ziffer schließen und ordnen nichts', await page.evaluate(() => window.inventory.isOpen() && !window.acts.length) && await page.inputValue(FIND) === 'mohree3', await page.inputValue(FIND));
    bad = await clipped(page);
    t.check('Inventar ohne abgeschnittenen Text', !bad.length, J(bad));
    await page.keyboard.press('Escape');
    t.check('Esc schließt aus dem Feld', !await page.evaluate(() => window.inventory.isOpen()));
  } catch (err) { t.check(`${name}: ohne Abbruch`, false, err.stack); }
  logs.push(...p.logs);
  await p.close();
}
fs.writeFileSync(path.join(run.dir, 'messwerte.txt'), `${t.lines.join('\n')}\n`);
const failed = t.done(logs);
await closeAll(browser);
process.exit(failed ? 1 : 0);
