// 2U · Bedienung des Hofs — Prüftor im Browser:  node plan/glimmertal/tests/browser/2u.mjs
// Testseite browser/pages/2u.html lädt ui/input.js, ui/hud.js und ui/panels.js dieser Arbeitskopie in ein nachgebildetes
// fableOS-Fenster. Ersatz für fehlende Nachbarn (F, K): Gegenstände mit Preisen über die Option items, Rezepte und Katalog als Daten.
// Geprüft (technik.md 11.8, 11.12 U):
//   A Anzeigen am Computer: setEnergy, setCoins, setDate, setHint (ersetzt die Zielanzeige), Meldungen zu den neuen Gründen,
//     showSummary (Klick, Taste, von selbst), setRest (Aufstehen, Bewegung geht weiter an die Eingabe), „Essen“ im Inventar,
//     gleiche Werte ohne DOM-Änderung, Kennungen und data-Attribute.
//   B Tafeln mit Maus und Tastatur: jede Aktion genau einmal mit den Nutzdaten aus 11.5, update behält Auswahl und Bereich,
//     gesperrte Rezepte sagen, was fehlt, Esc, „Fertig“, Tipp daneben; Tasten erreichen die Spielfläche nicht.
//   C 1180 × 820, 820 × 1180 und 390 × 844 mit Touch: Anzeigen, Ruhe, Morgen, Tafeln und Inventar ohne abgeschnittenen Text,
//     ohne Überdeckung (auch mit Schrittanzeige und Touch-Flächen aus 1K), alle Flächen ≥ 44 × 44, Antippen löst genau einmal aus.
//     Bildschirmfotos aller Zustände als JPEG.

import fs from 'node:fs';
import path from 'node:path';
import { BASE, WHERE, MUTE, assertServer, launch, openContext, closeAll, runDir, tally, sleep } from '../lib.mjs';

await assertServer();
const run = runDir('2u');
const t = tally();
const logs = [];
const PAGE = `${BASE}/plan/glimmertal/tests/browser/pages/2u.html`;
const J = (v) => JSON.stringify(v);
const shots = [];
const shot = async (page, name) => {
  await sleep(350);
  const file = path.join(run.dir, name);
  await page.screenshot({ path: file, type: 'jpeg', quality: 80 }).catch(() => {});
  if (fs.existsSync(file)) shots.push(`${name} (${Math.round(fs.statSync(file).size / 1024)} KB)`);
};
async function open(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.glimReady === true, null, { timeout: 15000 });
}
const take = (page) => page.evaluate(() => glim.take());
const only = (ev, kind) => ev.filter((e) => e[0] === kind);
const acts = (ev) => only(ev, 'act').map((e) => [e[1], e[2]]);
const actions = (ev) => only(ev, 'action').map((e) => e[1]);
const hit = (a, b) => a.l < b.r - 0.5 && a.r > b.l + 0.5 && a.t < b.b - 0.5 && a.b > b.t + 0.5;

const STOVE = { id: 'stove', name: 'Kochherd', pos: [3, 20, -4] };
const BARREL = { id: 'barrel', name: 'Fass', pos: [5, 20, -4] };
const CRATE = [-2, 20, 6];
const INV = { items: { 'item.crop.carrot': 7, 'item.crop.potato': 2, 'item.egg': 3, 'item.flour': 1, 'item.tool.hoe.wood': 1, 'item.food.soup': 2, 'block.plank': 14, 'item.crop.wheat': 5 } };
const SUMMARY = { day: 15, date: { season: 'summer', dayOfSeason: 1, year: 1 }, weather: 'sun', earned: 84, sold: [{ itemId: 'item.crop.carrot', n: 5 }, { itemId: 'item.egg', n: 2 }], energy: { value: 90, max: 100 }, note: 'late' };
const crateData = (more = {}) => ({ pos: CRATE, inventory: INV, shipping: { items: { 'item.crop.potato': 4 } }, delivery: { items: {} }, order: { items: { 'item.seed.lettuce': 6 } }, catalog: null, coins: 130, ...more });

/** Zustand einer Anzeige [data-glim-…]: data-Attribute, sichtbarer Text, sichtbar? */
const shown = (page, sel) => page.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el) return null;
  const vis = !el.hidden && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden' && el.getBoundingClientRect().width > 0;
  return { data: { ...el.dataset }, text: el.innerText.replace(/\s+/g, ' ').trim(), vis };
}, sel);
/** Rechtecke und Abschneiden aller Teile einer Fläche: Knöpfe und Textträger. */
const layoutOf = (page, rootSel) => page.evaluate((s) => {
  const root = document.querySelector(s);
  const r = (el) => { const b = el.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
  const visible = (el) => { const cs = getComputedStyle(el); const b = el.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 0 && b.height > 0; };
  // sichtbarer Teil: Rechteck geschnitten mit allen rollenden Vorfahren (was weggerollt ist, liegt nicht über anderem)
  const clip = (el) => {
    let b = r(el);
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (getComputedStyle(p).overflowY === 'visible' && getComputedStyle(p).overflowX === 'visible') continue;
      const c = r(p);
      b = { l: Math.max(b.l, c.l), t: Math.max(b.t, c.t), r: Math.min(b.r, c.r), b: Math.min(b.b, c.b) };
      if (b.r <= b.l || b.b <= b.t) return null;
    }
    return { ...b, w: b.r - b.l, h: b.b - b.t };
  };
  const buttons = [...root.querySelectorAll('button')].filter(visible).map((b) => ({ el: b, vis: clip(b) })).filter((x) => x.vis).map(({ el: b, vis }) => ({ ...vis, full: r(b), act: b.dataset.act, key: `${b.dataset.act}:${b.dataset.item || b.dataset.recipe || b.dataset.tab || ''}:${b.dataset.area || ''}`, text: b.innerText.trim() }));
  // abgeschnitten: Block mit mehr Inhalt als Breite (Text läuft über oder wird verdeckt)
  const clipped = [...root.querySelectorAll('*')].filter((el) => visible(el) && getComputedStyle(el).display !== 'inline' && el.clientWidth > 0
    && el.scrollWidth > el.clientWidth + 1 && el.innerText?.trim()).map((el) => `${el.tagName.toLowerCase()}.${el.className}: ${el.innerText.trim().slice(0, 30)}`);
  const box = root.querySelector('.glim-pan-box, .glim-inv-box, .glim-sum-card, .glim-rest-card');
  return { buttons, clipped, box: box ? r(box) : null, view: { w: innerWidth, h: innerHeight } };
}, rootSel);
const overlaps = (list) => { const out = []; for (const [i, a] of list.entries()) for (const b of list.slice(i + 1)) if (hit(a, b)) out.push(`${a.key}/${b.key}`); return out; };
const small = (list) => list.filter((b) => b.full.w < 44 || b.full.h < 44).map((b) => `${b.key} ${Math.round(b.w)}×${Math.round(b.h)}`);

const browser = await launch();
try {
  // =====================================================================================================================
  // A · Anzeigen am Computer
  // =====================================================================================================================
  {
    const c = await openContext(browser, { tag: 'Computer: ', width: 1180, height: 820 });
    const { page } = c;
    try {
      await open(page);
      const before = await page.evaluate(() => glim.probe());
      await page.evaluate(() => {
        glim.attach({ touch: false });
        glim.mountHud();
        glim.hud.setSlots([{ blockId: 'item.seed.carrot', count: 6 }, { blockId: 'block.grass', count: 12 }, null, null, null, null, null, null, null], 0);
        glim.hud.setClock({ label: '08:15', day: 3, night: false });
        glim.hud.setSave('both');
        glim.hud.setTarget({ hit: [1, 20, 2], adjacent: [1, 21, 2], mode: 'break', blockId: 'block.soil_sown' });
      });
      // ---- Energie
      for (const [e, want] of [[{ value: 72, max: 100 }, { value: '72', max: '100', low: 'false', text: '72' }], [{ value: 12, max: 100 }, { value: '12', max: '100', low: 'true', text: '12' }],
        [100, { value: '100', max: '100', low: 'false', text: '100' }]]) {
        await page.evaluate((x) => glim.hud.setEnergy(x), e);
        const s = await shown(page, '[data-glim-energy]');
        t.check(`A setEnergy(${J(e)}): [data-glim-energy] data-value ${want.value}, data-max ${want.max}, data-low ${want.low}, Zahl sichtbar`,
          s.vis && s.data.value === want.value && s.data.max === want.max && s.data.low === want.low && s.text === want.text, J(s));
      }
      await page.evaluate(() => glim.hud.setEnergy({ value: 12, max: 100 }));
      await sleep(600);                                  // Balken gleitet 0,4 s
      const low = await page.evaluate(() => { const el = document.querySelector('[data-glim-energy]'); const cs = getComputedStyle(el); const bar = el.querySelector('.glim-hud-meter > span'); return { bg: cs.backgroundColor, bar: getComputedStyle(bar).backgroundColor, w: bar.getBoundingClientRect().width / el.querySelector('.glim-hud-meter').getBoundingClientRect().width }; });
      t.check('A Energie unter 20: rote Fläche, roter Balken, Balkenlänge 12 %', /rgba?\(112, 26, 18/.test(low.bg) && /rgb\(255, 122, 102\)/.test(low.bar) && Math.abs(low.w - 0.12) < 0.03, J(low));
      // ---- Münzen und Datum
      await page.evaluate(() => { glim.hud.setCoins(1240); glim.hud.setDate({ season: 'spring', dayOfSeason: 3, year: 1, weather: 'rain' }); });
      let coins = await shown(page, '[data-glim-coins]');
      let date = await shown(page, '[data-glim-date]');
      let clock = await shown(page, '.glim-hud-clock');
      t.check('A setCoins(1240): [data-glim-coins] data-value 1240, „1.240“', coins.vis && coins.data.value === '1240' && coins.text === '1.240', J(coins));
      t.check('A setDate: [data-glim-date] „3. Frühling, Jahr 1“ mit Zeichen und „Regen“, data-season/-day/-year/-weather',
        date.vis && date.text === '3. Frühling, Jahr 1 Regen' && J([date.data.season, date.data.day, date.data.year, date.data.weather]) === J(['spring', '3', '1', 'rain'])
        && await page.evaluate(() => !!document.querySelector('[data-glim-date] svg[aria-label="Regen"]')), J(date));
      t.check('A mit Datum zeigt die Uhr kein „Tag 3“ mehr', clock.text === '08:15', J(clock));
      const rows = await page.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); return { clock: r('.glim-hud-clock'), date: r('[data-glim-date]'), energy: r('[data-glim-energy]'), coins: r('[data-glim-coins]') }; });
      t.check('A Datum steht neben der Uhr, Energie und Münzen darunter', Math.abs(rows.date.top - rows.clock.top) < 2 && rows.date.left > rows.clock.right
        && rows.energy.top >= rows.clock.bottom && Math.abs(rows.coins.top - rows.energy.top) < 2, J(rows));
      // je Bild gerufen: gleiche Werte ändern nichts
      await page.evaluate(() => glim.watch('.glim-hud-info'));
      await page.evaluate(() => { for (let i = 0; i < 3; i++) { glim.hud.setEnergy({ value: 12, max: 100 }); glim.hud.setCoins(1240); glim.hud.setDate({ season: 'spring', dayOfSeason: 3, year: 1, weather: 'rain' }); glim.hud.setRest(null); } });
      t.check('A setEnergy, setCoins, setDate, setRest mit gleichen Werten (neue Objekte): keine Änderung im DOM', (await page.evaluate(() => glim.mutations())) === 0);
      for (const w of ['sun', 'storm', 'snow', 'fog']) {
        await page.evaluate((x) => glim.hud.setDate({ season: 'winter', dayOfSeason: 14, year: 2, weather: x }), w);
        date = await shown(page, '[data-glim-date]');
        t.check(`A Wetter ${w}: Zeichen und Name`, date.data.weather === w && /^14\. Winter, Jahr 2 \S+/.test(date.text) && await page.evaluate((x) => !!document.querySelector(`[data-glim-date] svg[aria-label]`) && document.querySelector('[data-glim-date] svg').getAttribute('aria-label') === glim.HUD.WEATHER_NAME[x], w), J(date));
      }
      await page.evaluate(() => { glim.hud.setEnergy(null); glim.hud.setCoins(null); glim.hud.setDate(null); });
      const gone = await page.evaluate(() => ['[data-glim-energy]', '[data-glim-coins]', '[data-glim-date]'].map((s) => document.querySelector(s).hidden));
      clock = await shown(page, '.glim-hud-clock');
      t.check('A null blendet Energie, Münzen und Datum aus, die Uhr zeigt wieder „Tag 3“', gone.every(Boolean) && clock.text === '08:15 Tag 3', J({ gone, clock }));
      await page.evaluate(() => { glim.hud.setEnergy({ value: 72, max: 100 }); glim.hud.setCoins(130); glim.hud.setDate({ season: 'spring', dayOfSeason: 3, year: 1, weather: 'sun' }); });

      // ---- Hinweis am Fadenkreuz
      let aim = await shown(page, '.glim-hud-aim');
      t.check('A ohne Hinweis: Zielanzeige „Abbauen · Ackerboden mit Saat“', aim.text.startsWith('Abbauen') && await page.evaluate(() => document.querySelector('.glim-hud-aim').classList.contains('is-on')), J(aim));
      for (const [hint, key, text] of [[{ text: 'Gießen', control: 'use' }, 'Q', 'Q Gießen'], [{ text: 'Ernten', control: 'use' }, 'Q', 'Q Ernten'], [{ text: 'Feld räumen', control: 'break' }, 'Linksklick', 'Linksklick Feld räumen'], [{ text: 'Schlafen', control: 'use' }, 'Q', 'Q Schlafen']]) {
        await page.evaluate((x) => glim.hud.setHint(x), hint);
        const s = await shown(page, '[data-glim-hint]');
        const parts = await page.evaluate(() => { const el = document.querySelector('[data-glim-hint]'); const v = (x) => !!x && getComputedStyle(x).display !== 'none'; return { kbd: v(el.querySelector('kbd')) ? el.querySelector('kbd').textContent : null, ctl: v(el.querySelector('.glim-hud-hint-ctl')), aimOn: document.querySelector('.glim-hud-aim').classList.contains('is-on') }; });
        t.check(`A setHint(${J(hint)}): „${text}“ am Fadenkreuz, Taste ${key}, ohne Flächenname, Zielanzeige aus`,
          s.vis && s.data.control === hint.control && s.data.text === hint.text && s.text === text && parts.kbd === key && !parts.ctl && !parts.aimOn, J({ s, parts }));
      }
      const hintBox = await page.evaluate(() => { const a = document.querySelector('[data-glim-hint]').getBoundingClientRect(); const c = document.querySelector('.glim-hud-cross').getBoundingClientRect(); return { a: { t: a.top, cx: (a.left + a.right) / 2 }, c: { b: c.bottom, cx: (c.left + c.right) / 2 } }; });
      t.check('A Hinweis steht mittig unter dem Fadenkreuz', hintBox.a.t >= hintBox.c.b - 1 && Math.abs(hintBox.a.cx - hintBox.c.cx) < 2, J(hintBox));
      await page.evaluate(() => glim.watch('.glim-hud'));
      await page.evaluate(() => { for (let i = 0; i < 3; i++) glim.hud.setHint({ text: 'Schlafen', control: 'use' }); });
      t.check('A setHint mit gleichem Hinweis (neue Objekte): keine Änderung im DOM', (await page.evaluate(() => glim.mutations())) === 0);
      await page.evaluate(() => glim.hud.setTarget({ hit: [1, 20, 3], adjacent: [1, 21, 3], mode: 'break', blockId: 'block.grass' }));
      t.check('A neues Ziel bei gesetztem Hinweis: Zielanzeige bleibt aus', !(await page.evaluate(() => document.querySelector('.glim-hud-aim').classList.contains('is-on'))));
      await shot(page, 'a-anzeigen-hinweis.jpg');
      await page.evaluate(() => glim.hud.setHint(null));
      aim = await shown(page, '.glim-hud-aim');
      const hintGone = await shown(page, '[data-glim-hint]');
      t.check('A setHint(null): Hinweis weg, Zielanzeige wieder da', !hintGone.vis && aim.text === 'Abbauen · Gras' && await page.evaluate(() => document.querySelector('.glim-hud-aim').classList.contains('is-on')), J({ aim, hintGone }));

      // ---- Meldungen
      const codes = ['too_early', 'no_energy', 'no_tool', 'no_water', 'not_needed', 'not_ripe', 'wrong_season', 'not_ready', 'no_room', 'no_station', 'unknown_recipe', 'no_coins', 'not_for_sale', 'full'];
      const texts = [];
      for (const code of codes) { await page.evaluate((x) => glim.hud.setStatus(x), code); texts.push(await page.evaluate(() => document.querySelector('.glim-hud-status').textContent)); }
      const want = await page.evaluate((cs) => cs.map((x) => glim.HUD.reasonText(x)), codes);
      const statusH = await page.evaluate(() => Math.round(document.querySelector('.glim-hud-status').getBoundingClientRect().height));
      t.check('A setStatus zeigt für alle 14 neuen Gründe einen eigenen Satz', J(texts) === J(want) && new Set(texts).size === 14 && texts.every((x, i) => x !== codes[i]), J(texts));
      await page.evaluate(() => glim.hud.setStatus('no_energy'));
      t.check('A längste neue Meldung (no_energy) passt bei 1180 px in eine Zeile', (await page.evaluate(() => Math.round(document.querySelector('.glim-hud-status').getBoundingClientRect().height))) <= 34, `${statusH} px`);
      await page.evaluate(() => glim.hud.setStatus(''));

      // ---- Morgen
      await take(page);
      await page.evaluate((m) => glim.hud.showSummary(m), SUMMARY);
      let sum = await shown(page, '[data-glim-summary]');
      const sold = await page.evaluate(() => [...document.querySelectorAll('.glim-sum-sold > span')].map((s) => `${s.dataset.item}:${s.dataset.n}:${s.textContent}`));
      t.check('A showSummary: [data-glim-ui][data-view="summary"][data-glim-summary] mit data-day 15, data-earned 84, data-energy 90, data-weather sun, data-note late',
        sum.vis && sum.data.view === 'summary' && 'glimUi' in sum.data && J([sum.data.day, sum.data.earned, sum.data.energy, sum.data.weather, sum.data.note]) === J(['15', '84', '90', 'sun', 'late']), J(sum.data));
      t.check('A Morgenkarte: Tag und Datum, Wetter, Verkauftes mit Namen, Erlös, Energie mit Hinweis',
        /Guten Morgen!/.test(sum.text) && /Tag 15 · 1\. Sommer, Jahr 1/.test(sum.text) && /Heute: Sonnig/.test(sum.text) && J(sold) === J(['item.crop.carrot:5:5 × Möhre', 'item.egg:2:2 × Ei'])
        && /84 Münzen verdient/.test(sum.text) && /90 von 100/.test(sum.text) && sum.text.includes('Spät ins Bett gegangen'), sum.text);
      await shot(page, 'a-morgen.jpg');
      await sleep(650);                    // in den ersten 600 ms schließt nur der Knopf (Korrekturen B7)
      await page.click('[data-glim-summary] .glim-sum-card h2');
      await sleep(150);
      let ev = await take(page);
      t.check('A Klick auf die Morgenkarte schließt sie, ohne Aktion an der Spielfläche', (await shown(page, '[data-glim-summary]')) === null && actions(ev).length === 0, J(ev));
      await page.evaluate((m) => glim.hud.showSummary({ ...m, sold: [], earned: 0, note: 'Heute ist Markttag.', energy: 60 }), SUMMARY);
      sum = await shown(page, '[data-glim-summary]');
      t.check('A Morgen ohne Verkauf: „Gestern lag nichts in der Kiste.“, eigener Hinweis, Energie als Zahl', /Gestern lag nichts in der Kiste\./.test(sum.text) && !/verdient/.test(sum.text) && /Heute ist Markttag\./.test(sum.text) && /60 von 100/.test(sum.text), sum.text);
      const early = await page.evaluate((m) => {
        glim.hud.showSummary(m);
        const w = (repeat) => document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w', bubbles: true, cancelable: true, repeat }));
        document.querySelector('[data-glim-summary] h2').click(); w(false);
        const first = glim.hud.summaryOpen();
        return new Promise((r) => setTimeout(() => { w(true); r([first, glim.hud.summaryOpen()]); }, 700));
      }, SUMMARY);
      t.check('A in den ersten 600 ms schließen Klick und Taste die Karte nicht, eine gehaltene Taste nie', J(early) === '[true,true]', J(early));
      await page.keyboard.down('KeyW');
      await page.keyboard.up('KeyW');
      await sleep(100);
      ev = await take(page);
      t.check('A eine Taste (W) schließt die Morgenkarte und wird verbraucht: keine Bewegung', (await shown(page, '[data-glim-summary]')) === null && only(ev, 'move').length === 0, J(ev));
      await page.keyboard.down('KeyW');
      await page.keyboard.up('KeyW');
      ev = await take(page);
      t.check('A danach bewegt W wieder', only(ev, 'move').length === 2, J(ev));
      const t0 = Date.now();
      await page.evaluate((m) => glim.hud.showSummary(m), SUMMARY);
      await sleep(5000);
      const still = await shown(page, '[data-glim-summary]');
      await sleep(Math.max(0, 12000 + 900 - (Date.now() - t0)));
      t.check('A Morgenkarte bleibt 5 s stehen und schließt sich nach 12 s selbst', !!still?.vis && (await shown(page, '[data-glim-summary]')) === null);
      const close = await page.evaluate((m) => { const f = glim.hud.showSummary(m); window.__close = f; return typeof f; }, SUMMARY);
      await page.evaluate(() => window.__close());
      t.check('A showSummary liefert close(); close() schließt', close === 'function' && (await shown(page, '[data-glim-summary]')) === null);
      await page.evaluate((m) => { glim.hud.showSummary(m); glim.hud.showSummary(null); }, SUMMARY);
      t.check('A showSummary(null) schließt', (await shown(page, '[data-glim-summary]')) === null);

      // ---- Ruhe
      await take(page);
      await page.evaluate(() => glim.hud.setRest({ self: true, other: false }));
      let rest = await shown(page, '[data-glim-rest]');
      t.check('A setRest({ self, other: false }): „Gute Nacht“, du liegst, die andere ist noch wach, „Aufstehen“',
        rest.vis && rest.data.self === 'true' && rest.data.other === 'false' && /Gute Nacht/.test(rest.text) && /Du: liegt/.test(rest.text) && /Die andere: noch wach/.test(rest.text) && /Aufstehen/.test(rest.text), J(rest));
      const hidden = await page.evaluate(() => ['.glim-hud-cross', '.glim-hud-aim', '[data-glim-step]'].map((s) => { const el = document.querySelector(s); return !el || getComputedStyle(el).visibility === 'hidden'; }));
      t.check('A in Ruhe sind Fadenkreuz und Zielanzeige ausgeblendet', hidden.every(Boolean), J(hidden));
      await sleep(500);                                  // Einblenden 0,7 s
      await shot(page, 'a-ruhe.jpg');
      await page.click('[data-glim-rest] [data-act="wake"]');
      await sleep(120);
      ev = await take(page);
      t.check('A Klick auf „Aufstehen“: onWake genau einmal, keine Aktion an der Spielfläche', J(ev) === J([['wake']]), J(ev));
      for (const code of ['KeyW', 'KeyD']) { await page.keyboard.down(code); await page.keyboard.up(code); }
      ev = await take(page);
      t.check('A in Ruhe gehen W und D an die Eingabe (die Sitzung beendet damit die Ruhe)', only(ev, 'move').length === 4, J(ev));
      await page.evaluate(() => glim.hud.setRest({ self: true, other: true }));
      rest = await shown(page, '[data-glim-rest]');
      t.check('A beide liegen: „Ihr liegt beide – gleich wird es Morgen.“', rest.data.other === 'true' && /Die andere: liegt/.test(rest.text) && /Ihr liegt beide/.test(rest.text), J(rest));
      await page.evaluate(() => glim.hud.setRest({ self: false, other: true }));
      rest = await shown(page, '[data-glim-rest]');
      const waitPill = await shown(page, '.glim-hud-wait');
      t.check('A nur die andere liegt: keine Ruhefläche, Hinweis bei der Uhr', !rest.vis && rest.data.other === 'true' && rest.data.self === 'false' && waitPill.vis && waitPill.text === 'Die andere liegt schon im Bett', J({ rest, waitPill }));
      await page.evaluate(() => glim.hud.setRest(null));
      rest = await shown(page, '[data-glim-rest]');
      t.check('A setRest(null): alles aus, Fadenkreuz wieder da', !rest.vis && !(await shown(page, '.glim-hud-wait')).vis && await page.evaluate(() => getComputedStyle(document.querySelector('.glim-hud-cross')).visibility === 'visible'), J(rest));

      // ---- Essen im Inventar
      await page.evaluate((inv) => { glim.mountInventory(); glim.inv.open(inv); }, INV);
      const groups = await page.evaluate(() => [...document.querySelectorAll('.glim-inv-group')].map((g) => g.textContent));
      t.check('A Inventar nach Art gruppiert: Blöcke, Ernte, Tierprodukte, Werkzeuge, Material, Gerichte', J(groups) === J(['Blöcke', 'Ernte', 'Tierprodukte', 'Werkzeuge', 'Material', 'Gerichte']), J(groups));
      const eatState = () => page.evaluate(() => { const b = document.querySelector('.glim-inv [data-act="use"]'); return { hidden: b.hidden, item: b.dataset.item, text: b.textContent, disabled: b.disabled }; });
      t.check('A ohne Auswahl kein „Essen“', (await eatState()).hidden);
      await page.click('.glim-inv [data-act="item"][data-item="item.egg"]');
      t.check('A Ei gewählt (kein Gericht): kein „Essen“', (await eatState()).hidden);
      await page.click('.glim-inv [data-act="item"][data-item="item.food.soup"]');
      let eat = await eatState();
      t.check('A Möhrensuppe gewählt: „Essen +30 Energie“', !eat.hidden && eat.item === 'item.food.soup' && eat.text === 'Essen +30 Energie' && !eat.disabled, J(eat));
      await take(page);
      await shot(page, 'a-inventar-essen.jpg');
      await page.click('.glim-inv [data-act="use"]');
      ev = await take(page);
      t.check('A Klick auf „Essen“: onUse(item.food.soup) genau einmal, Inventar bleibt offen', J(ev) === J([['use', 'item.food.soup']]) && await page.evaluate(() => glim.inv.isOpen()), J(ev));
      await page.focus('.glim-inv [data-act="use"]');
      await page.keyboard.press('Enter');
      ev = await take(page);
      t.check('A Tastatur: Eingabe auf „Essen“ meldet onUse genau einmal', J(ev) === J([['use', 'item.food.soup']]), J(ev));
      await page.evaluate((inv) => glim.inv.update({ items: { ...inv.items, 'item.food.soup': 1 } }), INV);
      eat = await eatState();
      t.check('A update: Auswahl und „Essen“ bleiben', !eat.hidden && eat.item === 'item.food.soup' && await page.evaluate(() => document.querySelector('.glim-inv').dataset.sel === 'item:item.food.soup'), J(eat));
      await page.keyboard.press('Escape');
      await sleep(400);
      ev = await take(page);
      t.check('A Inventar schließt mit Esc wie bisher', J(ev) === J([['invClose']]), J(ev));

      await page.evaluate(() => { glim.inv.dispose(); glim.hud.dispose(); glim.hud.dispose(); glim.detach(); });
      const after = await page.evaluate(() => glim.probe());
      const left = await page.evaluate(() => document.querySelectorAll('.glim-hud, .glim-inv, .glim-sum, .glim-rest').length);
      t.check('A abgebaut: keine Elemente, keine Lauscher an window und document', left === 0 && J(after) === J(before), J({ left, before, after }));
    } finally {
      logs.push(...c.logs);
      await c.close();
    }
  }

  // =====================================================================================================================
  // B · Tafeln mit Maus und Tastatur
  // =====================================================================================================================
  {
    const c = await openContext(browser, { tag: 'Tafeln: ', width: 1180, height: 820 });
    const { page } = c;
    try {
      await open(page);
      const before = await page.evaluate(() => glim.probe());
      await page.evaluate(() => { glim.attach({ touch: false }); glim.mountHud(); glim.mountPanels(); });
      const state = () => page.evaluate(() => { const el = document.querySelector('.glim-pan'); return { ...el.dataset, open: el.dataset.open, hidden: el.hidden }; });
      const clickAct = async (sel) => { await page.click(`.glim-pan ${sel}`); await sleep(40); };

      // ---- Herd
      await take(page);
      await page.evaluate(({ st, inv }) => glim.panels.openCraft({ station: st, recipes: glim.RECIPES.stove, inventory: inv }), { st: STOVE, inv: INV });
      let s = await state();
      const recipes = await page.evaluate(() => [...document.querySelectorAll('.glim-pan [data-act="recipe"]')].map((b) => ({ id: b.dataset.recipe, locked: b.dataset.locked, label: b.getAttribute('aria-label'), text: b.innerText.replace(/\s+/g, ' ') })));
      t.check('B openCraft (Kochherd): [data-glim-ui][data-view="craft"], Titel, drei Rezepte mit Zutaten vorhanden/gebraucht',
        s.view === 'craft' && 'glimUi' in s && s.open === 'true' && recipes.length === 3 && (await page.evaluate(() => document.querySelector('.glim-pan h2').textContent)) === 'Kochherd'
        && recipes[0].text.includes('Möhre 7/2') && recipes[0].text.includes('Kartoffel 2/1'), J({ s, recipes }));
      t.check('B gesperrte Rezepte sind erkennbar und sagen, was fehlt', J(recipes.map((r) => r.locked)) === J(['false', 'true', 'true']) && recipes[1].label === 'Brot, es fehlen 1 Mehl'
        && recipes[2].label === 'Pfannkuchen mit Erdbeeren und Sahne, es fehlen 1 Kuhmilch und 3 Erdbeere', J(recipes.map((r) => r.label)));
      t.check('B Fokus liegt auf dem ersten Rezept', await page.evaluate(() => document.activeElement?.dataset.recipe === 'recipe.soup'));
      await clickAct('[data-act="recipe"][data-recipe="recipe.bread"]');
      s = await state();
      let miss = await page.evaluate(() => document.querySelector('.glim-pan [data-missing]')?.textContent);
      t.check('B gesperrtes Rezept gewählt: „Es fehlen noch 1 Mehl.“, Herstellen gesperrt', s.sel === 'recipe:recipe.bread' && miss === 'Es fehlen noch 1 Mehl.' && await page.evaluate(() => document.querySelector('.glim-pan [data-act="make"]').disabled), J({ s, miss }));
      await page.click('.glim-pan [data-act="make"]', { force: true });
      t.check('B Klick auf gesperrtes Herstellen löst nichts aus', acts(await take(page)).length === 0);
      await clickAct('[data-act="recipe"][data-recipe="recipe.soup"]');
      await clickAct('[data-act="more"]');
      s = await state();
      const plusOff = await page.evaluate(() => document.querySelector('.glim-pan [data-act="more"]').disabled);
      t.check('B Möhrensuppe: Anzahl 2 (mehr geben die Zutaten nicht her), „+“ gesperrt', s.sel === 'recipe:recipe.soup' && s.count === '2' && plusOff, J(s));
      await shot(page, 'b-herd.jpg');
      await clickAct('[data-act="make"]');
      let ev = await take(page);
      t.check('B „2× herstellen“: craft.make { recipeId, pos, count: 2 } genau einmal', J(acts(ev)) === J([['craft.make', { recipeId: 'recipe.soup', pos: STOVE.pos, count: 2 }]]), J(ev));
      await page.evaluate((inv) => glim.panels.update({ inventory: { items: { ...inv.items, 'item.crop.carrot': 3, 'item.crop.potato': 1, 'item.food.soup': 4 } } }), INV);
      s = await state();
      t.check('B update nach dem Herstellen: Auswahl bleibt, Anzahl rückt auf die neue Grenze 1', s.sel === 'recipe:recipe.soup' && s.count === '1', J(s));
      await page.evaluate((inv) => glim.panels.update({ inventory: { items: { ...inv.items, 'item.crop.carrot': 1, 'item.crop.potato': 0 } } }), INV);
      s = await state();
      miss = await page.evaluate(() => document.querySelector('.glim-pan [data-missing]')?.textContent);
      t.check('B update ohne Zutaten: Auswahl bleibt, jetzt gesperrt mit „Es fehlen noch …“', s.sel === 'recipe:recipe.soup' && miss === 'Es fehlen noch 1 Möhre und 1 Kartoffel.', J({ s, miss }));
      // Tastatur: Rezept wählen, Anzahl mit +, Herstellen mit Eingabe
      await page.evaluate((inv) => glim.panels.update({ inventory: inv }), INV);
      await page.focus('.glim-pan [data-act="recipe"][data-recipe="recipe.soup"]');
      await page.keyboard.press('Enter');                // abwählen
      await page.keyboard.press('Enter');                // wählen
      await page.keyboard.press('+');
      s = await state();
      let tabs = 0;
      while (tabs < 20 && !(await page.evaluate(() => document.activeElement?.dataset.act === 'make'))) { await page.keyboard.press('Tab'); tabs += 1; }
      await take(page);
      await page.keyboard.press('Enter');
      ev = await take(page);
      t.check('B Tastatur: Eingabe wählt, „+“ erhöht, Tab bis Herstellen, Eingabe stellt genau einmal her', s.sel === 'recipe:recipe.soup' && s.count === '2'
        && J(acts(ev)) === J([['craft.make', { recipeId: 'recipe.soup', pos: STOVE.pos, count: 2 }]]) && actions(ev).length === 0, J({ s, tabs, ev }));
      await page.keyboard.press('ArrowUp');
      const arrow = await page.evaluate(() => document.activeElement?.dataset.act || '');
      t.check('B Pfeiltasten wandern zwischen den Bedienelementen', arrow !== 'make' && arrow !== '', arrow);
      for (const code of ['KeyW', 'KeyQ', 'KeyE']) { await page.keyboard.down(code); await page.keyboard.up(code); }
      ev = await take(page);
      t.check('B offene Tafel: W, Q und E erreichen die Spielfläche nicht', ev.length === 0, J(ev));
      await page.keyboard.press('Escape');
      await sleep(400);
      ev = await take(page);
      t.check('B Esc schließt: onClose genau einmal, kein „menu“', J(ev) === J([['panelClose']]) && !(await page.evaluate(() => glim.panels.isOpen())), J(ev));

      // ---- von Hand
      await page.evaluate((inv) => glim.panels.openCraft({ station: null, recipes: glim.RECIPES.hand, inventory: inv }), INV);
      await clickAct('[data-act="recipe"][data-recipe="recipe.feed"]');
      await clickAct('[data-act="max"]');
      await clickAct('[data-act="make"]');
      ev = await take(page);
      t.check('B von Hand („Von Hand herstellen“): „Alle 2“, craft.make ohne pos genau einmal',
        (await page.evaluate(() => document.querySelector('.glim-pan h2').textContent)) === 'Von Hand herstellen' && J(acts(ev)) === J([['craft.make', { recipeId: 'recipe.feed', count: 2 }]]), J(ev));
      await clickAct('[data-act="done"]');
      ev = await take(page);
      t.check('B „Fertig“ schließt mit onClose', J(ev) === J([['panelClose']]), J(ev));

      // ---- Fass
      const barrelInv = { items: { 'item.crop.carrot': 9 } };
      await page.evaluate(({ st, inv }) => glim.panels.openCraft({ station: st, recipes: glim.RECIPES.barrel, inventory: inv }), { st: BARREL, inv: barrelInv });
      await clickAct('[data-act="recipe"][data-recipe="recipe.pickles"]');
      const noStep = await page.evaluate(() => !document.querySelector('.glim-pan [data-act="more"]') && document.querySelector('.glim-pan [data-act="start"]').textContent === 'Ansetzen');
      await clickAct('[data-act="start"]');
      ev = await take(page);
      t.check('B Fass: Rezept mit Tagen ohne Anzahl, „Ansetzen“: craft.start { pos, recipeId } genau einmal', noStep && J(acts(ev)) === J([['craft.start', { pos: BARREL.pos, recipeId: 'recipe.pickles' }]]), J(ev));
      await page.evaluate(() => glim.panels.update({ inventory: { items: { 'item.crop.carrot': 5 } }, job: { recipeId: 'recipe.pickles', ready: 8, today: 5 } }));
      let job = await page.evaluate(() => { const j = document.querySelector('.glim-pan-job'); return { ...j.dataset, text: j.innerText.replace(/\s+/g, ' '), collect: j.querySelector('[data-act="collect"]').disabled, start: document.querySelector('.glim-pan [data-act="start"]').disabled, miss: document.querySelector('.glim-pan [data-missing]')?.textContent, sel: document.querySelector('.glim-pan').dataset.sel }; });
      t.check('B laufender Auftrag: „Noch 3 Tage“, Entnehmen gesperrt, Ansetzen gesperrt mit Grund, Auswahl bleibt',
        job.ready === 'false' && job.left === '3' && /Noch 3 Tage/.test(job.text) && job.collect && job.start && /läuft schon etwas/.test(job.miss || '') && job.sel === 'recipe:recipe.pickles', J(job));
      await shot(page, 'b-fass.jpg');
      await page.evaluate(() => glim.panels.update({ job: { recipeId: 'recipe.pickles', ready: 8, today: 8 } }));
      job = await page.evaluate(() => { const j = document.querySelector('.glim-pan-job'); return { ...j.dataset, text: j.innerText.replace(/\s+/g, ' '), collect: j.querySelector('[data-act="collect"]').disabled }; });
      await clickAct('[data-act="collect"]');
      ev = await take(page);
      t.check('B fertig: „Fertig: Eingelegte Möhren“, „Entnehmen“: craft.collect { pos } genau einmal', job.ready === 'true' && /Fertig: Eingelegte Möhren/.test(job.text) && !job.collect
        && J(acts(ev)) === J([['craft.collect', { pos: BARREL.pos }]]), J({ job, ev }));
      await page.evaluate(() => glim.panels.close());
      t.check('B close() schließt ohne onClose', (await take(page)).length === 0 && !(await page.evaluate(() => glim.panels.isOpen())));

      // ---- Versandkiste mit Lieferung
      await page.evaluate((d) => glim.panels.openCrate({ ...d, catalog: glim.CATALOG }), crateData({ delivery: { items: { 'item.feed': 10, 'item.seed.lettuce': 6 } } }));
      s = await state();
      let tabList = await page.evaluate(() => [...document.querySelectorAll('.glim-pan [data-act="tab"]')].map((b) => `${b.dataset.tab}:${b.getAttribute('aria-selected')}:${b.firstChild.textContent}${b.querySelector('b') ? ` ${b.querySelector('b').textContent}` : ''}`));
      t.check('B openCrate mit Lieferung: [data-view="crate"], drei Bereiche, „Abholen“ offen mit 16 Stück', s.view === 'crate' && s.tab === 'collect' && J(tabList) === J(['sell:false:Verkaufen', 'order:false:Bestellen', 'collect:true:Abholen 16']), J({ s, tabList }));
      await shot(page, 'b-kiste-abholen.jpg');
      await clickAct('[data-act="pickup"]');
      ev = await take(page);
      t.check('B „Alles abholen“: order.collect { pos } genau einmal', J(acts(ev)) === J([['order.collect', { pos: CRATE }]]), J(ev));
      await page.evaluate(() => glim.panels.update({ delivery: { items: {} } }));
      s = await state();
      tabList = await page.evaluate(() => [...document.querySelectorAll('.glim-pan [data-act="tab"]')].map((b) => b.dataset.tab));
      t.check('B nach dem Abholen: „Abholen“ verschwindet, Verkaufen ist offen', s.tab === 'sell' && J(tabList) === J(['sell', 'order']), J({ s, tabList }));
      // ---- Verkaufen
      const sellList = await page.evaluate(() => [...document.querySelectorAll('.glim-pan [data-act="item"][data-area="sell"]')].map((b) => `${b.dataset.item}|${b.querySelector('small').textContent}`));
      t.check('B Verkaufen: Inventar mit Preis je Stück, nur Verkäufliches (keine Hacke, keine Bretter)', J(sellList) === J(['item.crop.carrot|7 Stück · je 12 Münzen', 'item.crop.potato|2 Stück · je 10 Münzen', 'item.egg|3 Stück · je 15 Münzen', 'item.flour|1 Stück · je 14 Münzen', 'item.food.soup|2 Stück · je 40 Münzen', 'item.crop.wheat|5 Stück · je 8 Münzen']), J(sellList));
      let total = await page.evaluate(() => { const el = document.querySelector('.glim-pan-total'); return { v: el.dataset.value, text: el.innerText.replace(/\s+/g, ' ') }; });
      t.check('B in der Kiste: 4 Kartoffeln, erwarteter Erlös 40 Münzen', total.v === '40' && /Erwarteter Erlös: 40 Münzen/.test(total.text)
        && (await page.evaluate(() => document.querySelector('.glim-pan [data-area="crate"][data-item="item.crop.potato"] small').textContent)) === '4 Stück · 40 Münzen', J(total));
      await clickAct('[data-act="item"][data-area="sell"][data-item="item.egg"]');
      await clickAct('[data-act="more"]');
      await shot(page, 'b-kiste-verkaufen.jpg');
      await clickAct('[data-act="put"]');
      ev = await take(page);
      t.check('B Ei, Anzahl 2, „In die Kiste“: ship.put { pos, itemId, count: 2 } genau einmal', J(acts(ev)) === J([['ship.put', { pos: CRATE, itemId: 'item.egg', count: 2 }]]), J(ev));
      await page.evaluate((inv) => glim.panels.update({ inventory: { items: { ...inv.items, 'item.egg': 1 } }, shipping: { items: { 'item.crop.potato': 4, 'item.egg': 2 } } }), INV);
      s = await state();
      total = await page.evaluate(() => document.querySelector('.glim-pan-total').dataset.value);
      t.check('B update: Auswahl (Ei) bleibt, Anzahl rückt auf 1, Erlös jetzt 70', s.sel === 'sell:item.egg' && s.count === '1' && total === '70', J({ s, total }));
      await clickAct('[data-act="item"][data-area="crate"][data-item="item.crop.potato"]');
      await clickAct('[data-act="max"]');
      await clickAct('[data-act="take"]');
      ev = await take(page);
      t.check('B Kartoffeln in der Kiste, „Alle 4“, „Zurücknehmen“: ship.take { pos, itemId, count: 4 } genau einmal', J(acts(ev)) === J([['ship.take', { pos: CRATE, itemId: 'item.crop.potato', count: 4 }]]), J(ev));
      await page.evaluate((inv) => glim.panels.update({ inventory: { items: { ...inv.items, 'item.egg': 1, 'item.crop.potato': 6 } }, shipping: { items: { 'item.egg': 2 } } }), INV);
      s = await state();
      t.check('B update: zurückgenommene Ware ist nicht mehr in der Kiste, die Auswahl fällt weg', s.sel === '' && s.tab === 'sell', J(s));
      // ---- Bestellen
      await clickAct('[data-act="tab"][data-tab="order"]');
      s = await state();
      const cat = await page.evaluate(() => [...document.querySelectorAll('.glim-pan [data-act="item"][data-area="order"]')].map((b) => `${b.dataset.item}|${b.querySelector('small').textContent}|${b.classList.contains('is-locked')}`));
      const ordered = await page.evaluate(() => [...document.querySelectorAll('.glim-pan [data-list="order"] > span')].map((x) => x.textContent));
      t.check('B Bestellen: Katalog mit Preis (Unbekanntes fehlt), zu Teures erkennbar, Geld, für morgen bestellt',
        s.tab === 'order' && J(cat) === J(['item.seed.carrot|je 4 Münzen|false', 'item.seed.lettuce|je 6 Münzen|false', 'item.seed.pumpkin|je 9 Münzen|false', 'item.feed|je 3 Münzen|false', 'item.animal.chicken|je 120 Münzen|false', 'item.animal.cow|je 600 Münzen|true'])
        && J(ordered) === J(['6 × Salatsaat']) && /Ihr habt 130 Münzen/.test(await page.evaluate(() => document.querySelector('.glim-pan-body').innerText))
        && (await page.evaluate(() => document.querySelector('.glim-pan-purse').dataset.coins)) === '130', J({ cat, ordered }));
      await clickAct('[data-act="item"][data-area="order"][data-item="item.animal.cow"]');
      miss = await page.evaluate(() => document.querySelector('.glim-pan [data-missing]')?.textContent);
      await page.click('.glim-pan [data-act="order"]', { force: true });
      ev = await take(page);
      t.check('B Kuh (600 Münzen): „Dafür reicht euer Geld nicht.“, Bestellen gesperrt, nichts ausgelöst', miss === 'Dafür reicht euer Geld nicht.' && acts(ev).length === 0, J({ miss, ev }));
      await clickAct('[data-act="item"][data-area="order"][data-item="item.feed"]');
      await clickAct('[data-act="more"]');
      await clickAct('[data-act="more"]');
      const orderBtn = await page.evaluate(() => document.querySelector('.glim-pan [data-act="order"]').innerText.replace(/\s+/g, ' '));
      await shot(page, 'b-kiste-bestellen.jpg');
      await clickAct('[data-act="order"]');
      ev = await take(page);
      t.check('B Futter, Anzahl 3: „Bestellen · 9 Münzen“, order.place { pos, itemId, count: 3 } genau einmal', orderBtn === 'Bestellen · 9 Münzen'
        && J(acts(ev)) === J([['order.place', { pos: CRATE, itemId: 'item.feed', count: 3 }]]), J({ orderBtn, ev }));
      await page.evaluate(() => glim.panels.update({ coins: 121, order: { items: { 'item.seed.lettuce': 6, 'item.feed': 3 } } }));
      s = await state();
      t.check('B update nach der Bestellung: Bereich und Auswahl bleiben, Geld 121', s.tab === 'order' && s.sel === 'order:item.feed' && s.count === '3'
        && (await page.evaluate(() => document.querySelector('.glim-pan-purse').dataset.coins)) === '121', J(s));
      await clickAct('[data-act="item"][data-area="order"][data-item="item.animal.chicken"]');
      const maxChicken = await page.evaluate(() => [document.querySelector('.glim-pan [data-act="max"]').disabled, document.querySelector('.glim-pan [data-act="more"]').disabled]);
      t.check('B Huhn (120 von 121 Münzen): höchstens eines', J(maxChicken) === J([true, true]), J(maxChicken));
      // Tipp neben die Tafel
      await page.mouse.click(8, 400);
      await sleep(200);
      ev = await take(page);
      t.check('B Klick neben die Tafel schließt mit onClose, ohne Aktion an der Spielfläche', J(ev) === J([['panelClose']]), J(ev));

      await page.evaluate(() => { glim.panels.dispose(); glim.panels.dispose(); glim.hud.dispose(); glim.detach(); });
      const after = await page.evaluate(() => glim.probe());
      const left = await page.evaluate(() => document.querySelectorAll('.glim-pan, .glim-hud').length);
      t.check('B abgebaut: keine Elemente, keine Lauscher an window und document', left === 0 && J(after) === J(before), J({ left, before, after }));
    } finally {
      logs.push(...c.logs);
      await c.close();
    }
  }

  // =====================================================================================================================
  // C · Drei Fenstergrößen mit Touch
  // =====================================================================================================================
  for (const [W, H, lage] of [[1180, 820, 'quer'], [820, 1180, 'hoch'], [390, 844, 'handy']]) {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
    await ctx.addInitScript(MUTE);
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`Touch ${lage}: ${m.type()}: ${m.text()}`); });
    page.on('pageerror', (e) => logs.push(`Touch ${lage}: pageerror: ${e.message}`));
    const cdp = await ctx.newCDPSession(page);
    const touch = (type, points = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id, radiusX: 8, radiusY: 8, force: 1 })) });
    const P = `C ${W}×${H} (${lage}): `;
    const tap = async (sel) => {
      const el = await page.$(sel);
      await el.scrollIntoViewIfNeeded();
      const b = await el.boundingBox();
      await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
      await sleep(120);
    };
    try {
      await open(page);
      await page.evaluate(() => { glim.attach({ touch: true }); glim.mountHud(); glim.mountInventory(); glim.mountPanels(); });
      await page.evaluate(() => {
        const h = glim.hud;
        h.setSlots([{ blockId: 'item.seed.carrot', count: 6 }, { blockId: 'block.grass', count: 12 }, null, { blockId: 'item.food.soup', count: 2 }, null, null, null, null, null], 0);
        h.setClock({ label: '19:40', day: 3, night: false });
        h.setDate({ season: 'autumn', dayOfSeason: 12, year: 1, weather: 'storm' });
        h.setEnergy({ value: 18, max: 100 });
        h.setCoins(12480);
        h.setSave('both');
        h.setStatus('no_energy');
        h.setTarget({ hit: [1, 20, 2], adjacent: [1, 21, 2], mode: 'break', blockId: 'block.bed' });
        h.setHint({ text: 'Schlafen', control: 'use' });
        h.setRest({ self: false, other: true });
        h.setStep({ chapterId: 'hof', chapterName: 'Hof', id: 'giessen', index: 2, count: 5, title: 'Gieß die frische Saat', text: 'Füll die Kanne am Bach und gieß jedes Feld, bevor die Sonne untergeht.', role: null });
      });
      await sleep(350);
      // ---- HUD: neue Anzeigen gegen alles andere
      const hudLay = await page.evaluate(() => {
        const r = (el) => { if (!el || el.hidden) return null; const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return null; const b = el.getBoundingClientRect(); return b.width > 0 ? { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height } : null; };
        const q = (s) => document.querySelector(s);
        const parts = { energy: r(q('[data-glim-energy]')), coins: r(q('[data-glim-coins]')), date: r(q('[data-glim-date]')), hint: r(q('[data-glim-hint]')), wait: r(q('.glim-hud-wait')),
          clock: r(q('.glim-hud-clock')), save: r(q('.glim-hud-save')), step: r(q('[data-glim-step]')), status: r(q('.glim-hud-status.is-on')), cross: r(q('.glim-hud-cross')), bar: r(q('.glim-hud-bar')) };
        const btns = Object.fromEntries([...document.querySelectorAll('.glim-touch-btn')].map((b) => [`touch:${b.dataset.act}`, r(b)]));
        const clipped = ['[data-glim-energy]', '[data-glim-coins]', '[data-glim-date]', '[data-glim-hint]', '.glim-hud-wait', '.glim-hud-status'].filter((s) => { const el = q(s); return el.scrollWidth > el.clientWidth + 1; });
        const hintCtl = (() => { const el = q('[data-glim-hint]'); const v = (x) => getComputedStyle(x).display !== 'none'; return { kbd: v(el.querySelector('kbd')), ctl: v(el.querySelector('.glim-hud-hint-ctl')), text: el.innerText.replace(/\s+/g, ' ').trim() }; })();
        return { parts, btns, clipped, hintCtl, stage: r(glim.stage) };
      });
      const NEW = ['energy', 'coins', 'date', 'hint', 'wait'];
      const all = { ...hudLay.parts, ...hudLay.btns };
      const missing = NEW.filter((k) => !all[k]);
      const cover = [];
      for (const k of NEW) for (const [o, rect] of Object.entries(all)) if (o !== k && rect && all[k] && hit(all[k], rect)) cover.push(`${k}/${o}`);
      const outside = Object.entries(all).filter(([, b]) => b && (b.l < hudLay.stage.l - 0.5 || b.r > hudLay.stage.r + 0.5 || b.t < hudLay.stage.t - 0.5 || b.b > hudLay.stage.b + 0.5)).map(([k]) => k);
      t.check(`${P}Energie, Münzen, Datum, Hinweis und „die andere liegt“ sichtbar, ganz im Bild, Text nicht abgeschnitten`, missing.length === 0 && outside.length === 0 && hudLay.clipped.length === 0, J({ missing, outside, clipped: hudLay.clipped }));
      t.check(`${P}keine neue Anzeige überdeckt Uhr, Sicherungsstand, Schrittanzeige, Meldung, Fadenkreuz, Leiste oder Touch-Flächen`, cover.length === 0, J(cover));
      const oldCover = [];
      for (const k of ['status', 'step']) for (const [o, rect] of Object.entries(all)) if (o !== k && rect && all[k] && !NEW.includes(o) && hit(all[k], rect)) oldCover.push(`${k}/${o}`);
      t.check(`${P}Meldung und Schrittanzeige überdecken nichts`, oldCover.length === 0, J(oldCover));
      t.check(`${P}Hinweis bei Touch: Flächenname „Benutzen“ statt Taste`, hudLay.hintCtl.ctl && !hudLay.hintCtl.kbd && hudLay.hintCtl.text === 'Benutzen Schlafen', J(hudLay.hintCtl));
      await shot(page, `c-${lage}-hud.jpg`);

      // ---- Ruhe
      await page.evaluate(() => { glim.hud.setHint(null); glim.hud.setRest({ self: true, other: false }); });
      await sleep(800);
      const restLay = await page.evaluate(() => {
        const r = (el) => { if (!el) return null; const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return null; const b = el.getBoundingClientRect(); return b.width > 0 ? { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height } : null; };
        const q = (s) => document.querySelector(s);
        const card = r(q('.glim-rest-card'));
        const others = { clock: r(q('.glim-hud-clock')), date: r(q('[data-glim-date]')), energy: r(q('[data-glim-energy]')), coins: r(q('[data-glim-coins]')), save: r(q('.glim-hud-save')), status: r(q('.glim-hud-status.is-on')), bar: r(q('.glim-hud-bar')),
          ...Object.fromEntries([...document.querySelectorAll('.glim-touch-btn')].map((b) => [`touch:${b.dataset.act}`, r(b)])) };
        return { card, wake: r(q('[data-glim-rest] [data-act="wake"]')), others, clipped: [...q('.glim-rest-card').querySelectorAll('*')].filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1).length };
      });
      const restCover = Object.entries(restLay.others).filter(([, b]) => b && hit(restLay.card, b)).map(([k]) => k);
      t.check(`${P}Ruhe: Karte überdeckt weder Anzeigen noch Touch-Flächen, „Aufstehen“ ≥ 44 × 44, kein Text abgeschnitten`,
        restCover.length === 0 && restLay.wake.w >= 44 && restLay.wake.h >= 44 && restLay.clipped === 0, J({ restCover, wake: restLay.wake, card: restLay.card }));
      await shot(page, `c-${lage}-ruhe.jpg`);
      await take(page);
      await tap('[data-glim-rest] [data-act="wake"]');
      let ev = await take(page);
      t.check(`${P}Antippen „Aufstehen“: onWake genau einmal, keine Aktion`, J(ev) === J([['wake']]), J(ev));
      // Steuerknüppel links unten geht weiter an die Eingabe
      const sx = Math.round(W * 0.18);
      const sy = Math.round(H * 0.5);
      await touch('touchStart', [[sx, sy, 1]]);
      for (let i = 1; i <= 5; i++) await touch('touchMove', [[sx, sy - i * 12, 1]]);
      await touch('touchEnd');
      await sleep(120);
      ev = await take(page);
      const fwd = only(ev, 'move').some((e) => e[1].forward > 0.3);
      t.check(`${P}in Ruhe: Wischen mit dem Steuerknüppel meldet Bewegung an die Sitzung`, fwd && actions(ev).length === 0, J(ev.slice(0, 4)));
      await page.evaluate(() => glim.hud.setRest(null));

      // ---- Morgen
      await page.evaluate((m) => glim.hud.showSummary(m), SUMMARY);
      await sleep(600);
      let lay = await layoutOf(page, '[data-glim-summary]');
      const inView = (b) => b.l >= -0.5 && b.t >= -0.5 && b.r <= lay.view.w + 0.5 && b.b <= lay.view.h + 0.5;
      t.check(`${P}Morgenkarte ganz im Bild, Knopf ≥ 44 × 44, kein Text abgeschnitten`, inView(lay.box) && small(lay.buttons).length === 0 && lay.clipped.length === 0, J({ box: lay.box, clipped: lay.clipped }));
      await shot(page, `c-${lage}-morgen.jpg`);
      await take(page);
      await tap('[data-glim-summary] [data-act="close"]');
      ev = await take(page);
      t.check(`${P}Antippen „Los geht’s“ schließt die Morgenkarte ohne Aktion`, (await page.$('[data-glim-summary]')) === null && actions(ev).length === 0, J(ev));

      // ---- Tafeln
      const panelCheck = async (name, file) => {
        // Der eben gedrückte Knopf bleibt seit Korrekturen B2 stehen und federt noch zurück (:active, .12 s): Ruhe abwarten, dann messen
        await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a instanceof CSSTransition).map((a) => a.finished.catch(() => {}))));
        lay = await layoutOf(page, '.glim-pan');
        const ov = overlaps(lay.buttons);
        const sm = small(lay.buttons);
        t.check(`${P}${name}: Tafel ganz im Bild, alle Flächen ≥ 44 × 44, keine Überdeckung, kein Text abgeschnitten`,
          inView(lay.box) && sm.length === 0 && ov.length === 0 && lay.clipped.length === 0, J({ box: lay.box, sm, ov, clipped: lay.clipped }));
        await shot(page, file);
      };
      await page.evaluate(({ st, inv }) => glim.panels.openCraft({ station: st, recipes: glim.RECIPES.stove, inventory: inv }), { st: STOVE, inv: INV });
      await tap('.glim-pan [data-act="recipe"][data-recipe="recipe.pancake"]');
      await panelCheck('Herd mit gesperrtem Rezept', `c-${lage}-herd-gesperrt.jpg`);
      await tap('.glim-pan [data-act="recipe"][data-recipe="recipe.soup"]');
      await tap('.glim-pan [data-act="more"]');
      await panelCheck('Herd, Möhrensuppe × 2', `c-${lage}-herd.jpg`);
      await take(page);
      await tap('.glim-pan [data-act="make"]');
      ev = await take(page);
      t.check(`${P}Antippen „2× herstellen“: craft.make genau einmal`, J(acts(ev)) === J([['craft.make', { recipeId: 'recipe.soup', pos: STOVE.pos, count: 2 }]]) && actions(ev).length === 0, J(ev));
      await page.evaluate(({ st }) => glim.panels.openCraft({ station: st, recipes: glim.RECIPES.barrel, inventory: { items: { 'item.crop.carrot': 2 } }, job: { recipeId: 'recipe.pickles', ready: 9, today: 7 } }), { st: BARREL });
      await tap('.glim-pan [data-act="recipe"][data-recipe="recipe.pickles"]');
      await panelCheck('Fass mit laufendem Auftrag', `c-${lage}-fass.jpg`);
      await page.evaluate((d) => glim.panels.openCrate({ ...d, catalog: glim.CATALOG }), crateData({ delivery: { items: { 'item.feed': 10 } } }));
      await panelCheck('Kiste „Abholen“', `c-${lage}-kiste-abholen.jpg`);
      await take(page);
      await tap('.glim-pan [data-act="pickup"]');
      ev = await take(page);
      t.check(`${P}Antippen „Alles abholen“: order.collect genau einmal`, J(acts(ev)) === J([['order.collect', { pos: CRATE }]]), J(ev));
      await tap('.glim-pan [data-act="tab"][data-tab="sell"]');
      await tap('.glim-pan [data-act="item"][data-area="sell"][data-item="item.food.soup"]');
      await panelCheck('Kiste „Verkaufen“', `c-${lage}-kiste-verkaufen.jpg`);
      await take(page);
      await tap('.glim-pan [data-act="put"]');
      ev = await take(page);
      t.check(`${P}Antippen „In die Kiste“: ship.put genau einmal`, J(acts(ev)) === J([['ship.put', { pos: CRATE, itemId: 'item.food.soup', count: 1 }]]), J(ev));
      await tap('.glim-pan [data-act="item"][data-area="crate"][data-item="item.crop.potato"]');
      await take(page);
      await tap('.glim-pan [data-act="take"]');
      ev = await take(page);
      t.check(`${P}Antippen „Zurücknehmen“: ship.take genau einmal`, J(acts(ev)) === J([['ship.take', { pos: CRATE, itemId: 'item.crop.potato', count: 1 }]]), J(ev));
      await tap('.glim-pan [data-act="tab"][data-tab="order"]');
      await tap('.glim-pan [data-act="item"][data-area="order"][data-item="item.animal.cow"]');
      await panelCheck('Kiste „Bestellen“ (zu teuer)', `c-${lage}-kiste-bestellen.jpg`);
      await tap('.glim-pan [data-act="item"][data-area="order"][data-item="item.seed.pumpkin"]');
      await take(page);
      await tap('.glim-pan [data-act="order"]');
      ev = await take(page);
      t.check(`${P}Antippen „Bestellen“: order.place genau einmal`, J(acts(ev)) === J([['order.place', { pos: CRATE, itemId: 'item.seed.pumpkin', count: 1 }]]), J(ev));
      await tap('.glim-pan [data-act="done"]');
      ev = await take(page);
      t.check(`${P}Antippen „Fertig“ schließt die Tafel`, J(ev) === J([['panelClose']]) && !(await page.evaluate(() => glim.panels.isOpen())), J(ev));

      // ---- Inventar mit Essen
      await page.evaluate((inv) => glim.inv.open(inv), INV);
      await tap('.glim-inv [data-act="item"][data-item="item.food.soup"]');
      lay = await layoutOf(page, '.glim-inv');
      const eatBtn = lay.buttons.find((b) => b.act === 'use');
      const ovInv = overlaps(lay.buttons);
      t.check(`${P}Inventar: „Essen“ sichtbar und ≥ 44 × 44 im Bild, keine Überdeckung, kein Text abgeschnitten`, !!eatBtn && eatBtn.w >= 44 && eatBtn.h >= 44 && eatBtn.b <= lay.view.h && eatBtn.t >= 0
        && small(lay.buttons).length === 0 && ovInv.length === 0 && lay.clipped.length === 0, J({ eatBtn, ovInv, clipped: lay.clipped }));
      await shot(page, `c-${lage}-inventar.jpg`);
      await take(page);
      await tap('.glim-inv [data-act="use"]');
      ev = await take(page);
      t.check(`${P}Antippen „Essen“: onUse genau einmal`, J(ev) === J([['use', 'item.food.soup']]), J(ev));
      await page.evaluate(() => { glim.inv.dispose(); glim.panels.dispose(); glim.hud.dispose(); glim.detach(); });
    } finally {
      await ctx.close().catch(() => {});
    }
  }
} finally {
  await closeAll(browser);
}

t.note(`Bildschirmfotos: ${shots.join(', ')}`);
const failed = t.done(logs);
const head = `Aufruf: GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/2u.mjs\nArbeitskopie: ${WHERE}\nNode ${process.version} · ${new Date().toISOString()}\n\n`;
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `${head}${t.lines.join('\n')}\n`);
console.log(`Bericht: ${path.relative(process.cwd(), run.dir)}`);
process.exit(failed ? 1 : 0);
