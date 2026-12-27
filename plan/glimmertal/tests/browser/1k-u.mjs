// 1K-U · Bedienung der Hofprobe — Prüftor im Browser:  node plan/glimmertal/tests/browser/1k-u.mjs
// Testseite browser/pages/1k-u.html lädt ui/input.js und ui/hud.js dieser Arbeitskopie in ein nachgebildetes fableOS-Fenster.
// Geprüft (technik.md 10.5):
//   A Computer: Q und T melden je Betätigung genau einmal use bzw. thread, mit und ohne eingefangenen Zeiger; optionen.off schaltet
//     sie einzeln ab; im Editor gibt es sie nicht; die Auslöser aus 1U bleiben.
//   B HUD: setStep für alle views der Prüfdaten (Kennungen, Zähler, Titel, Text, Bedienung mit Taste), gleiche view ohne Änderung,
//     neuer Schritt hebt sich hervor, Rollenwechsel nicht, Abschluss blendet nach 12 s aus, null entfernt; langer Text bricht um und
//     verdeckt weder Fadenkreuz noch Leiste, Uhr, Sicherungsstand oder Meldung; neue Meldungen; Saat in Leiste und Inventar.
//   C Touch bei 1180 × 820, 820 × 1180 und 844 × 390 (Handy quer): Flächen Benutzen und Faden, Maße, keine Überdeckung (Rechtecke
//     gemessen), Daumenbereich, je Antippen genau eine Aktion, Ziehen dreht nur den Blick, setThread, off, Editor, Schrittanzeige
//     mit Flächennamen. Bildschirmfotos aller Zustände als JPEG.

import fs from 'node:fs';
import path from 'node:path';
import { BASE, WHERE, MUTE, assertServer, launch, openContext, closeAll, runDir, tally, sleep } from '../lib.mjs';
import { hofprobe } from '../fixtures/index.mjs';

await assertServer();
const run = runDir('1k-u');
const t = tally();
const logs = [];
const PAGE = `${BASE}/plan/glimmertal/tests/browser/pages/1k-u.html`;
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
  await page.waitForFunction(() => window.glimReady === true, null, { timeout: 10000 });
}
const take = (page) => page.evaluate(() => glim.take());
const actions = (ev) => ev.filter((e) => e[0] === 'action').map((e) => (e[2] == null ? e[1] : `${e[1]}:${e[2]}`));
const moves = (ev) => ev.filter((e) => e[0] === 'move').map((e) => e[1]);
const looks = (ev) => ev.filter((e) => e[0] === 'look');
const only = (ev, kind) => ev.filter((e) => e[0] === kind);
const hit = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;

const SEED = 'item.seed.carrot';
const VIEWS = hofprobe().views;
const LONG = 'Stell dich an den Westgang, richte den Faden auf das Bündel in der Nische und halte still, bis die andere es geholt hat.';
const CTL = { thread: { key: 'T', name: 'Faden' }, use: { key: 'Q', name: 'Benutzen' } };
const ctlOf = (v) => (v.final ? null : v.role === 'light' ? 'thread' : v.role === 'fetch' ? 'use' : 'both');

/** Zustand der Schrittanzeige, wie die Spielerin ihn sieht. */
const stepState = (page) => page.evaluate(() => {
  const el = document.querySelector('[data-glim-step]');
  if (!el) return null;
  const vis = (x) => !!x && getComputedStyle(x).display !== 'none' && x.getBoundingClientRect().width > 0;
  const q = (s) => el.querySelector(s);
  return {
    step: el.dataset.step, role: el.dataset.role, control: el.dataset.control, final: el.dataset.final,
    count: q('.glim-hud-step-count')?.textContent ?? null, title: q('.glim-hud-step-title')?.textContent ?? null, text: q('.glim-hud-step-text')?.textContent ?? '',
    ctls: [...el.querySelectorAll('.glim-hud-step-ctl')].map((c) => ({ act: c.dataset.act, name: c.querySelector('span').textContent,
      key: vis(c.querySelector('kbd')) ? c.querySelector('kbd').textContent : null, touch: vis(c.querySelector('i')) })),
    fresh: el.hasAttribute('data-fresh'), gone: el.hasAttribute('data-gone'), hidden: el.hidden, opacity: Number(getComputedStyle(el).opacity),
    shown: vis(el) && Number(getComputedStyle(el).opacity) > 0.5,
  };
});
/** Rechtecke der HUD-Teile, die nichts verdecken darf (leere oder verborgene Teile fehlen). */
const hudRects = (page) => page.evaluate(() => {
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(el).opacity !== '0' ? { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height } : null; };
  const q = (s) => document.querySelector(s);
  const out = { bar: r(q('.glim-hud-bar')), cross: r(q('.glim-hud-cross')), aim: r(q('.glim-hud-aim.is-on')), status: r(q('.glim-hud-status.is-on')),
    clock: r(q('.glim-hud-clock:not([hidden])')), save: r(q('.glim-hud-save:not([hidden])')), mode: r(q('.glim-hud-mode:not([hidden])')),
    name: r(q('.glim-hud-name.is-on')), step: r(q('[data-glim-step]:not([hidden])')), stage: r(glim.stage) };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v));
});
const stepLayout = (page) => page.evaluate(() => {
  const el = document.querySelector('[data-glim-step]');
  const text = el.querySelector('.glim-hud-step-text');
  const lh = parseFloat(getComputedStyle(text).lineHeight);
  return { lines: Math.round(text.getBoundingClientRect().height / lh), overflowX: el.scrollWidth > el.clientWidth + 1 || text.scrollWidth > text.clientWidth + 1,
    width: Math.round(el.getBoundingClientRect().width) };
});
/** Schrittanzeige gegen Fadenkreuz, Zielanzeige, Leiste, Uhr, Sicherungsstand, Vorschlagsart, Meldung → Liste der Überdeckungen */
const stepCovers = (rects) => ['cross', 'aim', 'bar', 'clock', 'save', 'mode', 'status', 'name'].filter((k) => rects[k] && rects.step && hit(rects.step, rects[k]));

const browser = await launch();
try {
  // =====================================================================================================================
  // A · Computer: Q und T · B · HUD
  // =====================================================================================================================
  {
    const c = await openContext(browser, { tag: 'Computer: ', width: 1280, height: 800 });
    const { page } = c;
    try {
      await open(page);
      const before = await page.evaluate(() => glim.probe());
      const keys = await page.evaluate(() => ({ use: glim.KEYS.use, thread: glim.KEYS.thread, extra: glim.PLAY_ACTIONS }));
      t.check('A KEYS: use = KeyQ, thread = KeyT; PLAY_ACTIONS hängt use, thread und craft an die fünf aus 1U',
        keys.use === 'KeyQ' && keys.thread === 'KeyT' && J(keys.extra) === J(['gesture', 'inventory', 'photo', 'suggest', 'accept', 'use', 'thread', 'craft']), J(keys));
      await page.evaluate(() => glim.attach({ touch: false }));
      await page.mouse.move(640, 420);
      const press = async (code) => { await page.keyboard.down(code); await page.keyboard.down(code); await page.keyboard.up(code); };
      for (const lock of [false, true]) {
        if (lock) { await page.mouse.click(640, 420); await sleep(300); await take(page); }
        const locked = await page.evaluate(() => document.pointerLockElement === glim.stage);
        t.check(`A ${lock ? 'mit' : 'ohne'} eingefangenen Zeiger`, locked === lock, `gesperrt=${locked}`);
        for (const [code, act] of [['KeyQ', 'use'], ['KeyT', 'thread']]) {
          await press(code);
          const ev = await take(page);
          t.check(`A ${lock ? 'eingefangen' : 'frei'}: ${code.slice(3)} (gehalten, Wiederholung) → genau einmal ${act}`, J(actions(ev)) === J([act]) && moves(ev).length === 0, J(ev));
        }
      }
      await page.evaluate(() => glim.input.release());
      await sleep(200);
      await take(page);
      await press('KeyG');
      await press('KeyR');
      let ev = await take(page);
      t.check('A Auslöser aus 1U bleiben (G → gesture, R → accept)', J(actions(ev)) === J(['gesture', 'accept']), J(ev));
      await page.evaluate(() => glim.detach());
      for (const [off, want] of [[['use', 'thread'], ['gesture']], [['use'], ['thread', 'gesture']], [['thread'], ['use', 'gesture']]]) {
        await page.evaluate((o) => glim.attach({ touch: false, off: o }), off);
        for (const code of ['KeyQ', 'KeyT', 'KeyG']) await press(code);
        ev = await take(page);
        t.check(`A optionen.off = ${J(off)}: Q/T/G → ${J(want)}`, J(actions(ev)) === J(want), J(ev));
        await page.evaluate(() => glim.detach());
      }
      await page.evaluate(() => glim.attach({ touch: false, editor: true }));
      for (const code of ['KeyQ', 'KeyT', 'KeyB']) await press(code);
      ev = await take(page);
      t.check('A Editor: Q und T lösen nichts aus, B wechselt weiter die Art', J(actions(ev)) === J(['mode']), J(ev));
      await page.evaluate(() => glim.detach());

      // =================================================================================================================
      // B · HUD: Schrittanzeige
      // =================================================================================================================
      await page.evaluate(() => glim.attach({ touch: false }));
      await page.evaluate(() => {
        glim.mountHud();
        glim.hud.setSlots([{ blockId: 'block.grass', count: 12 }, { blockId: 'block.plank', count: 48 }, null, null, null, null, null, null, null], 0);
        glim.hud.setClock({ label: '08:15', day: 1, night: false });
        glim.hud.setSave('both');
        glim.hud.setTarget({ hit: [4, 13, 12], adjacent: [5, 13, 12], mode: 'break', blockId: 'block.seeds' });
      });
      t.check('B ohne setStep: keine Schrittanzeige', (await stepState(page)) === null);
      for (const [i, v] of VIEWS.entries()) {
        await page.evaluate(() => glim.stepMutations());
        await page.evaluate((x) => glim.hud.setStep(x), v);
        const s = await stepState(page);
        const want = ctlOf(v);
        const ctls = want === 'both' ? ['thread', 'use'] : want ? [want] : [];
        const countText = v.final ? `${v.chapterName} geschafft` : `Schritt ${v.index} von ${v.count}`;
        const okIds = s && s.step === v.id && s.role === (v.role || '') && s.final === String(v.final) && s.control === (want || '');
        const okText = s && s.count === countText && s.title === v.title && s.text === v.text && s.shown;
        const okCtl = s && J(s.ctls.map((x) => [x.act, x.name, x.key, x.touch])) === J(ctls.map((a) => [a, CTL[a].name, CTL[a].key, false]));
        t.check(`B setStep views[${i}] ${v.id}/${v.role}: [data-glim-step] data-step, data-role, Zähler, Titel, Text, Bedienung ${J(ctls.map((a) => `${CTL[a].key} ${CTL[a].name}`))}`,
          okIds && okText && okCtl, J(s));
        const mut = await page.evaluate(() => glim.stepMutations());
        await page.evaluate((x) => { glim.hud.setStep(JSON.parse(JSON.stringify(x))); glim.hud.setStep({ ...x }); }, v);
        const again = await page.evaluate(() => glim.stepMutations());
        t.check(`B views[${i}] zweimal (neue Objekte): keine Änderung im DOM`, mut > 0 && again === 0, `erst ${mut}, dann ${again} Änderungen`);
        const freshWant = i !== 2;           // views[2] ist derselbe Schritt wie views[1], nur die Rolle wechselt
        if (i === 2) {
          t.check('B Rollenwechsel im selben Schritt (holen: light → fetch): Text und Bedienung neu, keine neue Hervorhebung',
            s.fresh === false && s.text === v.text && s.control === 'use', J(s));
        } else t.check(`B views[${i}] neuer Schritt hebt sich hervor (data-fresh)`, s.fresh === freshWant, J(s));
        if (i === 0) {
          await page.evaluate(() => { document.body.dataset.scene = 'dunkel'; });
          await shot(page, 'schritt-faden-computer.jpg');
          await page.evaluate(() => { document.body.dataset.scene = 'hell'; });
        }
        if (i === 1) {
          await shot(page, 'schritt-holen-halterin.jpg');
          await sleep(2600);
          const later = await stepState(page);
          t.check('B Hervorhebung endet nach gut 2 s', later.fresh === false && later.shown, J(later));
        }
        if (i === 3) {
          const t0 = Date.now();
          await shot(page, 'schritt-abschluss.jpg');
          await sleep(4000);
          let f = await stepState(page);
          t.check('B Abschluss nach 4 s noch sichtbar, ohne Bedienung', f.shown && !f.gone && f.ctls.length === 0 && f.count === 'Hofprobe geschafft', J(f));
          await sleep(Math.max(0, 12000 + 900 - (Date.now() - t0)));
          f = await stepState(page);
          t.check('B Abschluss blendet nach 12 s aus (data-gone, hidden)', f.gone && f.hidden && !f.shown && f.step === 'frei', J(f));
          await page.evaluate(() => glim.stepMutations());
          await page.evaluate((x) => glim.hud.setStep({ ...x }), v);
          const m1 = await page.evaluate(() => glim.stepMutations());
          await page.evaluate((x) => glim.hud.setStep({ ...x, role: 'light' }), v);
          f = await stepState(page);
          t.check('B ausgeblendeter Abschluss bleibt aus: gleiche view ändert nichts, Rollenwechsel zeigt ihn nicht wieder', m1 === 0 && f.hidden && f.role === 'light', J({ m1, f }));
        }
      }
      await page.evaluate(() => glim.hud.setStep(null));
      t.check('B setStep(null) entfernt die Anzeige', (await stepState(page)) === null && (await page.evaluate(() => document.querySelectorAll('[data-glim-step]').length)) === 0);
      await page.evaluate((x) => glim.hud.setStep(x), VIEWS[0]);
      let s = await stepState(page);
      t.check('B nach null: Schritt erscheint wieder, hervorgehoben', s && s.shown && s.fresh && s.step === 'faden', J(s));
      await page.evaluate((x) => glim.hud.setStep({ ...x, control: 'thread' }), VIEWS[0]);
      s = await stepState(page);
      t.check('B view.control (falls die Schrittfolge es nennt) hat Vorrang: faden ohne Rolle → T Faden', s.control === 'thread' && J(s.ctls.map((x) => x.key)) === J(['T']), J(s.ctls));

      // langer Text: Umbruch und keine Überdeckung
      await page.evaluate(({ v, long }) => {
        glim.hud.setStep({ ...v, id: 'lang', title: 'Fadenlicht halten und still stehen', text: long });
        glim.hud.setStatus('not_lit');
        glim.hud.setTarget({ hit: [4, 13, 12], adjacent: [5, 13, 12], mode: 'place' });
      }, { v: VIEWS[1], long: LONG });
      await sleep(250);
      let lay = await stepLayout(page);
      let rects = await hudRects(page);
      t.check(`B langer Text (${LONG.length} Zeichen) bricht um, ohne seitlich überzustehen`, lay.lines >= 2 && !lay.overflowX, J(lay));
      t.check('B Schrittanzeige verdeckt weder Fadenkreuz, Zielanzeige, Leiste, Uhr, Sicherungsstand noch Meldung (1280 × 800)',
        stepCovers(rects).length === 0 && rects.step.r < rects.cross.l, J({ covers: stepCovers(rects), step: rects.step, cross: rects.cross }));
      await page.evaluate(() => { document.body.dataset.scene = 'dunkel'; });
      await shot(page, 'schritt-lang-computer.jpg');
      await page.evaluate(() => { document.body.dataset.scene = 'hell'; glim.hud.setStatus(''); });

      // neue Meldungen
      const codes = ['locked', 'no_sight', 'not_lit', 'own_thread', 'not_tillable', 'not_soil'];
      const shown = [];
      for (const code of codes) {
        await page.evaluate((x) => glim.hud.setStatus(x), code);
        shown.push(await page.evaluate(() => (document.querySelector('.glim-hud-status.is-on') ? document.querySelector('.glim-hud-status').textContent : '')));
      }
      const texts = await page.evaluate((cs) => cs.map((x) => glim.reasonText(x)), codes);
      t.check('B setStatus zeigt verständliche Sätze für locked, no_sight, not_lit, own_thread, not_tillable, not_soil',
        J(shown) === J(texts) && texts.every((x, i) => x !== codes[i] && /^[A-ZÄÖÜ].*\.$/.test(x)) && new Set(texts).size === 6, J(texts));
      const oneLine = await page.evaluate(() => { const el = document.querySelector('.glim-hud-status'); return el.getBoundingClientRect().height < 2 * parseFloat(getComputedStyle(el).lineHeight) + 16; });
      await page.evaluate(() => glim.hud.setStatus('own_thread'));
      const statusH = await page.evaluate(() => Math.round(document.querySelector('.glim-hud-status').getBoundingClientRect().height));
      t.check('B längste neue Meldung (own_thread) passt in eine Zeile', oneLine && statusH <= 34, `${statusH} px hoch`);
      await page.evaluate(() => glim.hud.setStatus(''));

      // =================================================================================================================
      // B · Saat in Leiste und Inventar
      // =================================================================================================================
      await page.evaluate((id) => glim.hud.setSlots([{ blockId: id, count: 3 }, { blockId: 'block.grass', count: 12 }, { blockId: 'block.seeds', count: 1 }, null, null, null, null, null, null], 0), SEED);
      await sleep(80);
      const slotView = () => page.evaluate(() => [...document.querySelectorAll('.glim-hud-slot')].slice(0, 3).map((b) => {
        const sw = b.querySelector('.glim-hud-swatch');
        const cs = sw && getComputedStyle(sw);
        return { kind: b.dataset.kind, block: b.dataset.block, label: b.getAttribute('aria-label'), count: b.querySelector('.glim-hud-count')?.textContent ?? null,
          item: sw?.classList.contains('is-item'), radius: cs?.borderRadius, color: sw?.querySelector('svg') && getComputedStyle(sw.querySelector('svg')).color, w: Math.round(sw?.getBoundingClientRect().width || 0) };
      }));
      let sv = await slotView();
      const nameShown = await page.evaluate(() => (document.querySelector('.glim-hud-name.is-on') ? document.querySelector('.glim-hud-name').textContent : ''));
      t.check('B Leiste: Saat als Symbol in Möhrenfarbe mit Menge, Name aus itemDef',
        sv[0].kind === 'item' && sv[0].item && sv[0].color === 'rgb(226, 146, 64)' && sv[0].count === '3' && sv[0].label === '1: Möhrensaat, 3' && nameShown === 'Möhrensaat', J({ sv: sv[0], nameShown }));
      // Seit 3UI sind die Felder der Leiste kantige Pixelrahmen ohne gerundete Ecken.
      t.check('B Leiste: Blöcke bleiben eckige Farbfelder (auch das Saatgutbündel)', sv[1].kind === 'block' && !sv[1].item && sv[1].radius === '0px' && sv[2].kind === 'block' && sv[2].label === '3: Saatgutbündel, 1', J(sv.slice(1)));
      await page.evaluate(() => glim.hud.setTarget({ hit: [-10, 19, 1], adjacent: [-10, 20, 1], mode: 'place' }));
      let aim = await page.evaluate(() => document.querySelector('.glim-hud-aim').textContent);
      await page.evaluate((id) => glim.hud.setSlots([{ blockId: id, count: 3 }, { blockId: 'block.grass', count: 12 }, { blockId: 'block.seeds', count: 1 }, null, null, null, null, null, null], 1), SEED);
      const aim2 = await page.evaluate(() => document.querySelector('.glim-hud-aim').textContent);
      t.check('B Zielanzeige: mit Saat „Benutzen · Möhrensaat“, mit Block weiter „Setzen“', aim === 'Benutzen · Möhrensaat' && aim2 === 'Setzen · Gras', J([aim, aim2]));
      await page.evaluate((id) => glim.hud.setSlots([{ blockId: id, count: 0 }, null, null, null, null, null, null, null, null], 0), SEED);
      sv = await slotView();
      aim = await page.evaluate(() => document.querySelector('.glim-hud-aim').textContent);
      t.check('B Saat mit Menge 0: gedämpft, ohne Zahl (k13, B27), „kein Material“', !sv[0].count && sv[0].item && aim === 'Benutzen · kein Material'
        && await page.evaluate(() => document.querySelector('.glim-hud-slot').classList.contains('is-empty')), J({ sv: sv[0], aim }));
      await page.evaluate((id) => glim.hud.setSlots([{ blockId: id, count: 3 }, { blockId: 'block.grass', count: 12 }, { blockId: 'block.plank', count: 48 }, { blockId: 'block.lantern', count: 4 }, null, null, null, null, null], 0), SEED);
      await page.evaluate((x) => { document.body.dataset.scene = 'dunkel'; glim.hud.setStep(x); }, VIEWS[2]);
      await shot(page, 'leiste-saat.jpg');
      await page.evaluate(() => { document.body.dataset.scene = 'hell'; });

      await page.evaluate(() => glim.mountInventory());
      const inv0 = { items: { [SEED]: 3, 'block.grass': 12, 'block.plank': 48 }, bar: ['block.grass', 'block.plank', null, null, null, null, null, null, null] };
      await page.evaluate((x) => glim.inv.open(x), inv0);
      const invView = () => page.evaluate((id) => {
        const el = document.querySelector('.glim-inv');
        const b = el.querySelector(`[data-act="item"][data-item="${id}"]`);
        const sw = b?.querySelector('.glim-inv-sw');
        return { name: b?.querySelector('.glim-inv-name')?.firstChild?.textContent, small: b?.querySelector('small')?.textContent, label: b?.getAttribute('aria-label'),
          kind: sw?.dataset.kind, radius: sw && getComputedStyle(sw).borderRadius, color: sw?.querySelector('svg') && getComputedStyle(sw.querySelector('svg')).color,
          order: [...el.querySelectorAll('[data-act="item"]')].map((x) => x.dataset.item),
          bar: [...el.querySelectorAll('[data-act="slot"]')].map((x) => (x.querySelector('.glim-inv-sw') ? `${x.querySelector('.glim-inv-sw').dataset.kind}:${x.getAttribute('aria-label')}` : null)) };
      }, SEED);
      let iv = await invView();
      t.check('B Inventar: Möhrensaat mit Menge, Symbol in Möhrenfarbe, nach den Blöcken',
        iv.name === 'Möhrensaat' && iv.small === '3 Stück' && iv.kind === 'item' && iv.color === 'rgb(226, 146, 64)' && iv.order.at(-1) === SEED, J(iv));
      await page.click(`.glim-inv [data-act="item"][data-item="${SEED}"]`);
      await page.click('.glim-inv [data-act="slot"][data-slot="2"]');
      ev = await take(page);
      const bars = only(ev, 'bar').map((e) => e[1]);
      iv = await invView();
      t.check('B Inventar: Saat auf Platz 3 legen meldet onBar mit der Kennung und zeigt sie als Gegenstand',
        bars.length === 1 && bars[0][2] === SEED && bars[0].length === 9 && iv.bar[2] === 'item:Platz 3: Möhrensaat, 3 Stück' && iv.small === '3 Stück · Platz 3', J({ bars, bar: iv.bar }));
      await page.evaluate((x) => glim.inv.update(x), { items: { [SEED]: 3, 'block.grass': 12, 'block.plank': 48 }, bar: ['block.grass', 'block.plank', SEED, null, null, null, null, null, null] });
      await page.click('.glim-inv [data-act="item"][data-item="block.grass"]');
      await shot(page, 'inventar-saat.jpg');
      await page.keyboard.press('Escape');
      await sleep(450);
      ev = await take(page);
      t.check('B Inventar schließt mit Esc wie bisher (onClose einmal, kein menu)', J(ev) === J([['invClose']]), J(ev));

      // Aufräumen
      await page.evaluate(() => { glim.inv.dispose(); glim.hud.dispose(); glim.hud.dispose(); glim.detach(); glim.stopObserver(); });
      const after = await page.evaluate(() => glim.probe());
      const left = await page.evaluate(() => document.querySelectorAll('.glim-hud, .glim-inv, .glim-touch, [data-glim-step]').length);
      t.check('A–B abgebaut: keine Elemente, keine Lauscher an window und document', left === 0 && J(after) === J(before), J({ left, before, after }));
    } finally {
      logs.push(...c.logs);
      await c.close();
    }
  }

  // =====================================================================================================================
  // C · Touch: iPad quer und hoch, Handy quer
  // =====================================================================================================================
  for (const [W, H, lage] of [[1180, 820, 'quer'], [820, 1180, 'hoch'], [844, 390, 'handy']]) {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
    await ctx.addInitScript(MUTE);
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`Touch ${lage}: ${m.type()}: ${m.text()}`); });
    page.on('pageerror', (e) => logs.push(`Touch ${lage}: pageerror: ${e.message}`));
    const cdp = await ctx.newCDPSession(page);
    const touch = (type, points = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id, radiusX: 8, radiusY: 8, force: 1 })) });
    const P = `C ${W}×${H} (${lage}): `;
    try {
      await open(page);
      await page.evaluate(() => glim.attach({ touch: true }));
      await page.evaluate(({ id, v, long }) => {
        glim.mountHud();
        glim.hud.setSlots([{ blockId: id, count: 3 }, { blockId: 'block.grass', count: 12 }, { blockId: 'block.plank', count: 48 }, null, { blockId: 'block.lantern', count: 4 }, null, null, null, null], 0);
        glim.hud.setClock({ label: '08:15', day: 1, night: false });
        glim.hud.setSave('local');
        glim.hud.setStatus('not_lit');
        glim.hud.setTarget({ hit: [4, 13, 12], adjacent: [5, 13, 12], mode: 'place' });
        glim.hud.setStep({ ...v, text: long });
        glim.input.setThread(true);
      }, { id: SEED, v: VIEWS[1], long: LONG });
      await sleep(300);
      const btns = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.glim-touch-btn')].map((b) => {
        const r = b.getBoundingClientRect();
        return [b.dataset.act, { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height, label: b.getAttribute('aria-label'), text: b.textContent, on: b.classList.contains('is-on'), pressed: b.getAttribute('aria-pressed') }];
      })));
      const rects = await hudRects(page);
      const acts = Object.keys(btns);
      t.check(`${P}Flächen „Benutzen“ und „Faden“ stehen neben den bisherigen`, acts.includes('use') && acts.includes('thread') && btns.use.text === 'Benutzen' && btns.thread.text === 'Faden'
        && J(acts.sort()) === J(['accept', 'break', 'camera', 'gesture', 'inventory', 'jump', 'menu', 'place', 'suggest', 'thread', 'use']), J(acts));
      const size = Object.fromEntries(acts.map((x) => [x, `${Math.round(btns[x].w)}×${Math.round(btns[x].h)}`]));
      t.check(`${P}alle Flächen ≥ 44 × 44 CSS-Pixel`, acts.every((x) => btns[x].w >= 44 && btns[x].h >= 44), J(size));
      const pairs = [];
      for (const [i, x] of acts.entries()) for (const y of acts.slice(i + 1)) if (hit(btns[x], btns[y])) pairs.push(`${x}/${y}`);
      t.check(`${P}Flächen überdecken sich nicht (Rechtecke)`, pairs.length === 0, J(pairs));
      const cover = [];
      for (const x of acts) for (const k of ['bar', 'cross', 'aim', 'status', 'clock', 'save', 'step', 'name']) if (rects[k] && hit(btns[x], rects[k])) cover.push(`${x}/${k}`);
      t.check(`${P}keine Fläche über Leiste, Fadenkreuz, Zielanzeige, Meldung, Uhr, Sicherungsstand oder Schrittanzeige`, cover.length === 0, J(cover));
      const out = acts.filter((x) => btns[x].l < rects.stage.l || btns[x].r > rects.stage.r || btns[x].t < rects.stage.t || btns[x].b > rects.stage.b);
      t.check(`${P}alle Flächen ganz im Bild`, out.length === 0, J(out));
      // Daumenbereich: Mitte höchstens 320 px vom Seitenrand; vom unteren Rand höchstens die Hälfte (iPad) bzw. drei Viertel (Handy)
      const reachY = lage === 'handy' ? 0.75 : 0.5;
      const reach = ['use', 'thread'].map((x) => { const b = btns[x]; const cx = (b.l + b.r) / 2; const cy = (b.t + b.b) / 2; return [x, Math.round(Math.min(cx - rects.stage.l, rects.stage.r - cx)), Math.round(rects.stage.b - cy)]; });
      t.check(`${P}Benutzen und Faden mit dem rechten Daumen erreichbar (≤ 320 px vom Rand, ≤ ${reachY * 100} % der Höhe)`, reach.every(([, dx, dy]) => dx <= 320 && dy <= rects.stage.h * reachY)
        && btns.use.l > rects.stage.l + rects.stage.w / 2 && btns.thread.l > rects.stage.l + rects.stage.w / 2, J(reach));
      t.check(`${P}setThread(true) zeigt an der Fläche „Faden“, dass die eigene Figur hält`, btns.thread.on && btns.thread.pressed === 'true' && !btns.use.on, J(btns.thread));
      const sc = stepCovers(rects);
      const lay = await stepLayout(page);
      t.check(`${P}Schrittanzeige mit ${LONG.length} Zeichen bricht um und verdeckt weder Fadenkreuz, Leiste, Uhr, Sicherungsstand noch Meldung`,
        sc.length === 0 && lay.lines >= 2 && !lay.overflowX && rects.step.r < rects.cross.l, J({ sc, lay, step: rects.step }));
      const st = await stepState(page);
      t.check(`${P}Schrittanzeige nennt bei Touch den Flächennamen „Faden“ ohne Taste`, J(st.ctls) === J([{ act: 'thread', name: 'Faden', key: null, touch: true }]), J(st.ctls));
      await shot(page, `touch-${lage}.jpg`);
      await page.evaluate(() => glim.input.setThread(false));
      const offNow = await page.evaluate(() => { const b = document.querySelector('.glim-touch-btn[data-act="thread"]'); return { on: b.classList.contains('is-on'), pressed: b.getAttribute('aria-pressed') }; });
      t.check(`${P}setThread(false) nimmt die Anzeige zurück`, !offNow.on && offNow.pressed === 'false', J(offNow));
      await take(page);

      const center = (x) => [Math.round((btns[x].l + btns[x].r) / 2), Math.round((btns[x].t + btns[x].b) / 2)];
      let id = 1;
      for (const act of ['use', 'thread']) {
        const [x, y] = center(act);
        await touch('touchStart', [[x, y, id]]);
        await sleep(60);
        let e = await take(page);
        const early = actions(e).length;
        await touch('touchEnd');
        id += 1;
        await sleep(150);
        e = await take(page);
        t.check(`${P}Antippen ${act}: nichts beim Aufsetzen, genau eine Aktion beim Loslassen`, early === 0 && J(actions(e)) === J([act]) && moves(e).length === 0, J(e));
        await page.touchscreen.tap(x, y);
        await sleep(150);
        e = await take(page);
        t.check(`${P}touchscreen.tap ${act}: genau eine Aktion`, J(actions(e)) === J([act]), J(e));
        await touch('touchStart', [[x, y, id]]);
        for (let i = 1; i <= 8; i++) await touch('touchMove', [[x - i * 10, y - i * 4, id]]);
        await touch('touchEnd');
        id += 1;
        await sleep(100);
        e = await take(page);
        const sum = looks(e).reduce((s, l) => s + l[1].dyaw, 0);
        t.check(`${P}Blick ziehen, auf ${act} angesetzt: dreht, löst nichts aus`, actions(e).length === 0 && sum > 0.3, `${J(actions(e))} dyaw=${sum.toFixed(3)}`);
      }
      // abschalten und Editor
      for (const [opts, want, name] of [[{ off: ['use', 'thread'] }, [], 'off = [use, thread]: keine der beiden Flächen'], [{ off: ['thread'] }, ['use'], 'off = [thread]: nur Benutzen'],
        [{ off: ['use'] }, ['thread'], 'off = [use]: nur Faden'], [{ editor: true }, [], 'Editor: weder Benutzen noch Faden']]) {
        const got = await page.evaluate((o) => { glim.detach(); glim.attach({ touch: true, ...o }); return [...document.querySelectorAll('.glim-touch-btn')].map((b) => b.dataset.act); }, opts);
        t.check(`${P}${name}`, J(got.filter((x) => x === 'use' || x === 'thread')) === J(want) && got.includes('break'), J(got));
      }
      await page.evaluate(() => { glim.detach(); glim.hud.dispose(); });
    } finally {
      await ctx.close().catch(() => {});
    }
  }
} finally {
  await closeAll(browser);
}

t.note(`Bildschirmfotos: ${shots.join(', ')}`);
const failed = t.done(logs);
const head = `Aufruf: GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/1k-u.mjs\nArbeitskopie: ${WHERE}\nNode ${process.version} · ${new Date().toISOString()}\n\n`;
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `${head}${t.lines.join('\n')}\n`);
console.log(`Bericht: ${path.relative(process.cwd(), run.dir)}`);
process.exit(failed ? 1 : 0);
