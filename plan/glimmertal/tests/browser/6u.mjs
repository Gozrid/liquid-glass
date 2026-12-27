// 6U · Freies Formen und Abspann: das echte Tagebuch, HUD und den Abspann in Desktop, Touch hochkant und Touch quer bedienen.
// Die Partie (play.js) ersetzt hier ein kleiner Prüfaufbau mit demselben Muster: Bedienimpulse → freeformNext → Ansichten neu.
// blueprintCells und blueprintNeed aus 6S (sim/building.js) kommen als Ersatz mit derselben Signatur herein.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { assertServer, BASE, launch, openContext, runDir, tally } from '../lib.mjs';

await assertServer();
const run = runDir('6u');
const tallying = tally();
const browser = await launch({ headless: true });
const logs = [];
const metrics = { platform: `${process.platform} ${process.arch}`, node: process.version, browser: browser.version(), screens: [], shots: [] };
const check = (name, value, extra = '') => assert.ok(tallying.check(name, value, extra), name);
const base = '/assets/js/os/store/apps/glimmer';

async function setup(page) {
  await page.evaluate(async (base) => {
    await import(`${base}/ui/theme.js`);
    const hud = await import(`${base}/ui/hud.js`);
    const { giftView } = await import(`${base}/ui/controls.js`);
    const { mountJournal } = await import(`${base}/ui/journal.js`);
    const { mountCredits, creditsData } = await import(`${base}/ui/credits.js`);
    const { STORY_CHAPTERS, blockTable } = await import(`${base}/content/catalog.js`);
    const { DEFAULT_LOOKS } = await import(`${base}/content/looks.js`);
    const blocks = blockTable();
    // Ersatz für sim/building.js (6S, Commit 67368a0): gleiche Signatur, gleicher Drehsinn
    const byOffset = (a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0];
    const blueprintCells = (bp, { turn = 0, mirror = null } = {}) => {
      const [w, h, d] = bp.size;
      const cells = bp.cells.map(([dx, dy, dz, id]) => {
        let x = mirror === 'x' ? w - 1 - dx : dx;
        let z = mirror === 'z' ? d - 1 - dz : dz;
        let width = w, depth = d;
        for (let i = 0; i < turn; i++) { [x, z] = [z, width - 1 - x]; [width, depth] = [depth, width]; }
        return [x, dy, z, id];
      }).sort(byOffset);
      return { size: turn % 2 ? [d, h, w] : [w, h, d], cells };
    };
    const blueprintNeed = (bp) => {
      const n = {};
      for (const c of bp.cells) n[c[3]] = (n[c[3]] ?? 0) + 1;
      return Object.fromEntries(Object.keys(n).sort().map((k) => [k, n[k]]));
    };
    const helpers = { blueprintCells, blueprintNeed };
    const finale = { id: 'finale', name: 'Über den Wolken', format: 2, steps: [
      { id: 'start', title: 'Der Ballon', text: { both: 'Am Ballonplatz wartet der Korb.' }, next: 'abspann' },
      { id: 'abspann', title: 'Abspann', text: { both: 'Schaut gemeinsam zurück.' }, next: 'frei' },
      { id: 'frei', title: 'Das Tal leuchtet', text: { both: 'Das Tal leuchtet wieder, der Ballon bleibt bereit.' }, next: null }] };
    const folgejahr = { id: 'folgejahr', name: 'Ein Jahr danach', format: 2, steps: [
      { id: 'start', title: 'Ein neues Jahr', text: { both: 'Lindhain feiert euch.' }, next: 'frei' },
      { id: 'frei', title: 'Weiter so', text: { both: 'Das Leben im Tal geht weiter.' }, next: null }] };
    const chapters = { ...STORY_CHAPTERS, finale, folgejahr };
    const done = (id) => ({ step: 'frei', done: chapters[id].steps.slice(0, -1).map((s) => s.id) });
    const story = Object.fromEntries(['prolog', 'altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor'].map((id) => [id, done(id)]));
    const root = document.querySelector('.glim');
    const actions = [];
    const events = [];
    const data = {
      actorId: 'a', actors: { a: { pos: [2.5, 20, 2.5] }, b: { pos: [4.5, 20, 3.5] } }, chapters,
      anchors: [{ placeId: 'weidenhang', id: 'door', pos: [0, 20, 0] }, { placeId: 'weidenhang', id: 'ballon', pos: [8, 20, 6] },
        { placeId: 'lindhain', id: 'market', pos: [-21, 20, -40] },
        { placeId: 'himmelsinseln', id: 'korb-tal', pos: [27, 20, -25] }, { placeId: 'himmelsinseln', id: 'korb-inseln', pos: [31, 45, -40] }],
      records: { story, storySettings: { main: { peaceful: false } }, look: { a: DEFAULT_LOOKS[1], b: DEFAULT_LOOKS[2] },
        ability: { thread: { from: 'prolog' }, formstab: { from: 'altwald' } }, blueprint: {},
        inventory: { a: { items: { 'block.plank': 9, 'block.stone': 2 } } } },
      view: null, gift: null, freeform: null, formActive: false,
    };
    const aim = { hit: [10, 19, 10], adjacent: [10, 20, 10] };
    let journal;
    let view;
    const paint = () => {
      view.setGift(giftView({ gift: data.gift, freeform: hud.freeformView({ hand: data.freeform, blueprints: data.records.blueprint,
        inventory: data.records.inventory.a, aim, helpers: { blueprintCells, blueprintNeed } }) }));
      journal.update(data);
    };
    const freeform = (event) => {
      events.push(event);
      data.freeform = hud.freeformNext(data.freeform, event);
      if (event.type === 'hold' || event.hold) { data.gift = 'freiform'; journal.close(); }
      if (event.type === 'drop') data.gift = null;
      if (event.type === 'journal') journal.open({ ...data, page: 'blueprints' });
      paint();
    };
    const credits = mountCredits(root, { onAct: (kind, payload) => actions.push({ kind, payload }), pace: 0 });
    const creditsFor = () => creditsData({ view: data.view, chapters, records: data.records, actorId: 'a', actors: data.actors, names: { b: 'Mara' } });
    journal = mountJournal(root, {
      onAct: (kind, payload) => actions.push({ kind, payload }), onClose: () => {}, onForm: () => {},
      onGift: (id) => { events.push({ gift: id }); data.gift = data.gift === id ? null : id; journal.close(); paint(); },
      onFreeform: freeform, onCredits: () => { journal.close(); credits.play(creditsFor()); }, blocks, helpers,
    });
    view = hud.mountHud(root, { blocks, onJournal: () => journal.open(data), onFreeform: freeform });
    view.setClock({ label: '10:30', day: 4, night: false });
    view.setSlots([{ blockId: 'block.plank', count: 9 }, { blockId: 'block.stone', count: 2 }, null, null, null, null, null, null, null], 0);
    const hudApi = view;
    window.t = {
      data, actions, events, aim, helpers,
      open: (page) => journal.open({ ...data, page }), update: () => paint(), close: () => journal.close(),
      corner: (pos) => freeform({ type: 'corner', pos }),
      result: (kind, payload, accepted = true) => freeform({ type: 'result', kind, payload, accepted }),
      marks: () => hud.freeformMarks({ hand: data.freeform, blueprints: data.records.blueprint, aim, blueprintCells }),
      expected: (turn, mirror) => blueprintCells(data.records.blueprint[data.freeform.id], { turn, mirror }).cells.map((c) => c.join(',')).join(' '),
      place: () => { const p = hud.placePayload(data.freeform, aim.adjacent); if (p) actions.push({ kind: 'blueprint.place', payload: p }); return p; },
      offer: () => credits.offer(data.view, 'a', creditsFor),
      creditsOpen: () => credits.isOpen(),
      auto: async () => {
        const other = mountCredits(root, { pace: 150 });
        other.play(creditsFor());
        await new Promise((r) => setTimeout(r, 520));
        const page = other.page();
        other.dispose();
        return page;
      },
      dispose: () => { hudApi.dispose(); journal.dispose(); credits.dispose(); },
    };
    paint();
  }, base);
}

try {
  for (const [mode, width, height, touch, slug] of [['Desktop', 1024, 720, false, 'desktop'], ['Touch hochkant', 390, 740, true, 'hoch'], ['Touch quer', 740, 390, true, 'quer']]) {
    const context = await openContext(browser, { width, height, hasTouch: touch, tag: `${mode}: ` });
    const { page } = context;
    await page.route(`${BASE}/freiform-test`, (route) => route.fulfill({ contentType: 'text/html', body: `<!doctype html>
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <style>body{margin:0;background:#3c5a46}.glim{position:relative;display:block;width:100vw;height:100dvh;overflow:hidden}</style><main class="glim"></main>` }));
    await page.goto(`${BASE}/freiform-test`);
    await setup(page);
    const at = (key) => page.locator(`[data-key="${key}"]`);
    const activate = (loc) => touch ? loc.tap() : loc.click();
    const actions = () => page.evaluate(() => window.t.actions.splice(0));
    const shot = async (name) => { if (name.startsWith('abspann')) await page.waitForTimeout(1000); const file = `${name}-${slug}.png`; await page.screenshot({ path: path.join(run.dir, file) }); metrics.shots.push(file); };
    const dialog = page.getByRole('dialog', { name: 'Tagebuch' });
    const fits = async (loc) => {
      const box = await loc.boundingBox();
      const overflow = await loc.evaluate((el) => el.scrollWidth > el.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth);
      return !overflow && box.x >= 0 && box.y >= 0 && box.x + box.width <= width + 0.5 && box.y + box.height <= height + 0.5;
    };
    const targets = (sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].filter((b) => b.offsetParent && !b.hidden)
      .map((b) => b.getBoundingClientRect()).filter((r) => r.width < 44 || r.height < 44).length, sel);

    // 1 · Vor der Freischaltung fehlt das Werkzeug
    await page.evaluate(() => window.t.open('blueprints'));
    await dialog.waitFor();
    check(`${mode} · vor der Freischaltung: keine Seite Blaupausen, Kapitelseite offen`, !await at('tab-blueprints').isVisible() && await at('tab-chapter').getAttribute('aria-pressed') === 'true');
    check(`${mode} · vor der Freischaltung: Freies Formen verborgen und nicht wählbar`,
      await page.locator('[data-ability="freiform"]').getAttribute('data-unlocked') === 'false' && await at('freiform').count() === 0);

    // 2 · Freischalten und die Gabe wählen
    await page.evaluate(() => { window.t.data.records.ability.freiform = { from: 'finale' }; window.t.update(); });
    check(`${mode} · nach der Freischaltung: Gabe und Seite erscheinen`, await at('freiform').textContent() === 'Freies Formen benutzen' && await at('tab-blueprints').isVisible());
    await activate(at('freiform'));
    check(`${mode} · Gabe wählen kommt als Impuls an und schließt das Tagebuch`, !await dialog.isVisible()
      && (await page.evaluate(() => window.t.events.splice(0))).some((e) => e.gift === 'freiform'));
    const strip = page.locator('[data-glim-gift]');
    check(`${mode} · HUD zeigt Freies Formen zum Kopieren`, await strip.isVisible() && await strip.getAttribute('data-mode') === 'copy'
      && (await strip.innerText()).includes('erste Ecke'));

    // 3 · Zwei Ecken markieren und benennen
    await page.evaluate(() => { window.t.corner([4, 20, 6]); window.t.corner([2, 21, 3]); window.t.open('blueprints'); });
    await dialog.waitFor();
    const nameField = page.locator('[data-key="bp-name"]');
    check(`${mode} · neue Blaupause mit Größe und Namensvorschlag`, (await dialog.innerText()).includes('3 × 2 × 4') && await nameField.inputValue() === 'Bauwerk 1');
    await activate(nameField);
    await nameField.fill('');
    check(`${mode} · leerer Name sperrt Speichern`, await at('bp-save').isDisabled());
    await nameField.pressSequentially('Gartenhaus wasd');
    check(`${mode} · Tippen im Namensfeld bleibt im Feld (auch W, A, S, D)`, await nameField.inputValue() === 'Gartenhaus wasd');
    await nameField.fill('Gartenhaus');
    await shot('blaupause-neu');
    await activate(at('bp-save'));
    assert.deepEqual(await actions(), [{ kind: 'blueprint.copy', payload: { from: [4, 20, 6], to: [2, 21, 3], name: 'Gartenhaus' } }]);
    check(`${mode} · blueprint.copy mit Ecken und Namen als Bedienimpuls`, true);

    // Bestätigte Kopie: Datensatz wie 6S, Ecken leer
    await page.evaluate(() => {
      const t = window.t;
      t.data.records.blueprint.bp41 = { id: 'bp41', name: 'Gartenhaus', size: [3, 2, 2], by: 'a', tick: 41, cells: [
        [0, 0, 0, 'block.plank'], [1, 0, 0, 'block.plank'], [2, 0, 0, 'block.plank'], [0, 0, 1, 'block.plank'], [2, 0, 1, 'block.stone'], [2, 1, 1, 'block.roof']] };
      t.result('blueprint.copy', {});
    });
    const item = page.locator('.glim-journal-prints li[data-id="bp41"]');
    check(`${mode} · Liste zeigt Größe, Blockzahl und Bedarf gegen den Bestand`, (await item.innerText()).includes('3 × 2 × 2 · 6 Blöcke')
      && await item.locator('[data-item="block.roof"]').getAttribute('data-missing') === 'true'
      && await item.locator('[data-item="block.plank"]').getAttribute('data-missing') === 'false'
      && (await item.innerText()).includes('Es fehlen 1 × Dachziegel'));
    check(`${mode} · Namensfeld verschwindet nach der Kopie`, await nameField.count() === 0);

    // 4 · Vorlage wählen, drehen, spiegeln: Vorschau im Tagebuch folgt der Hand
    await activate(at('bp-pick-bp41'));
    const shape = page.locator('[data-view="bp-shape"]');
    const cellsShown = () => page.locator('[data-view="bp-shape"] svg').getAttribute('data-cells');
    check(`${mode} · Vorlage gewählt, Draufsicht ohne Umformung`, await shape.isVisible() && await cellsShown() === await page.evaluate(() => window.t.expected(0, null)));
    if (touch) await activate(at('bp-turn'));
    else { await at('bp-turn').focus(); await page.keyboard.press('Enter'); }
    check(`${mode} · Drehen ändert die Draufsicht wie blueprintCells (turn 1)`, await shape.getAttribute('data-turn') === '1'
      && await cellsShown() === await page.evaluate(() => window.t.expected(1, null))
      && await page.locator('[data-view="bp-shape"] svg').getAttribute('data-size') === '2,2,3');
    await activate(at('bp-mirror-x'));
    check(`${mode} · Spiegeln an X ändert die Draufsicht wie blueprintCells (turn 1, x)`, await shape.getAttribute('data-mirror') === 'x'
      && await cellsShown() === await page.evaluate(() => window.t.expected(1, 'x')) && await at('bp-mirror-x').getAttribute('aria-pressed') === 'true');
    check(`${mode} · Tagebuch ohne Überlauf, alle Knöpfe mindestens 44 × 44`, await fits(dialog) && await targets('.glim-journal button') === 0);
    await shot('blaupause-vorlage');
    await activate(at('bp-hold'));
    check(`${mode} · in die Hand nehmen schließt das Tagebuch`, !await dialog.isVisible());

    // 5 · HUD: drehen über die Leiste, Vorschau und Nutzdaten stimmen überein
    check(`${mode} · HUD zeigt Vorlage mit Umformung und Fehlbestand`, await strip.getAttribute('data-mode') === 'place' && await strip.getAttribute('data-turn') === '1'
      && await strip.getAttribute('data-mirror') === 'x' && (await strip.innerText()).includes('Es fehlen 1 × Dachziegel'));
    await activate(strip.locator('button[data-act="turn"]'));
    await activate(strip.locator('button[data-act="mirror"]'));
    const marks = await page.evaluate(() => window.t.marks());
    const payload = await page.evaluate(() => window.t.place());
    const expected = (await page.evaluate(() => window.t.expected(2, 'z'))).split(' ').map((c) => c.split(','))
      .map(([x, y, z, id]) => [payload.origin[0] + +x, payload.origin[1] + +y, payload.origin[2] + +z, id].join());
    check(`${mode} · Leiste dreht und spiegelt weiter (turn 2, z)`, payload.turn === 2 && payload.mirror === 'z' && await strip.getAttribute('data-turn') === '2');
    check(`${mode} · Vorschauzellen gleich Zielzellen der Nutzdaten`, JSON.stringify(marks.map((m) => [...m.pos, m.blockId].join())) === JSON.stringify(expected)
      && marks.every((m) => m.kind === 'ghost' && m.mine && m.preview));
    assert.deepEqual(await actions(), [{ kind: 'blueprint.place', payload: { id: 'bp41', origin: [10, 20, 10], turn: 2, mirror: 'z' } }]);
    check(`${mode} · blueprint.place mit id, origin, turn, mirror als Bedienimpuls`, true);
    check(`${mode} · HUD-Leiste im Fenster, Knöpfe mindestens 44 × 44`, await fits(strip) && await targets('[data-glim-gift] button') === 0);
    await shot('hud-freiform');

    // 6 · Löschen mit Rückfrage
    await activate(strip.locator('button[data-act="list"]'));
    await dialog.waitFor();
    await activate(at('bp-delete-bp41'));
    check(`${mode} · Löschen fragt nach und sendet noch nichts`, (await item.innerText()).includes('wirklich löschen') && (await actions()).length === 0);
    await activate(at('bp-keep-bp41'));
    check(`${mode} · Behalten bricht ab`, (await actions()).length === 0 && await at('bp-delete-bp41').isVisible());
    await activate(at('bp-delete-bp41'));
    await activate(at('bp-remove-bp41'));
    assert.deepEqual(await actions(), [{ kind: 'blueprint.remove', payload: { id: 'bp41' } }]);
    check(`${mode} · blueprint.remove nach Bestätigung als Bedienimpuls`, true);
    await page.evaluate(() => { delete window.t.data.records.blueprint.bp41; window.t.result('blueprint.remove', { id: 'bp41' }); });
    check(`${mode} · gelöschte Vorlage: Hand zurück auf Kopieren`, await page.evaluate(() => window.t.data.freeform.mode) === 'copy'
      && (await dialog.innerText()).includes('Noch keine Blaupausen'));

    // 7 · Karte mit Himmelsinseln und Ballon, Verlauf mit Finale und Folgejahr
    await activate(at('tab-map'));
    check(`${mode} · Karte zeigt Himmelsinseln und den Ballon`, await page.locator('.glim-journal-map [data-kind="sky"]').count() === 1
      && await page.locator('.glim-journal-map [data-kind="balloon"]').count() === 2 && (await dialog.innerText()).includes('Himmelsinseln'));
    await shot('karte-himmelsinseln');

    // 8 · Abspann beim Schritt abspann: einmal, genau eine Zustimmung, überspringbar
    await page.evaluate(() => {
      const t = window.t;
      t.data.records.story.finale = { step: 'abspann', done: ['start'] };
      t.data.view = { chapterId: 'finale', chapterName: 'Über den Wolken', id: 'abspann', index: 2, count: 3, title: 'Abspann', text: 'Schaut gemeinsam zurück.',
        role: null, final: false, agree: 'step', votes: { step: {} }, peaceful: false, mark: null };
      t.close();
    });
    check(`${mode} · Abspann öffnet sich genau einmal`, await page.evaluate(() => [window.t.offer(), window.t.offer()].join()) === 'true,false');
    const creditsBox = page.getByRole('dialog', { name: 'Abspann' });
    const creditsRoot = page.locator('[data-view="credits"]');
    check(`${mode} · Abspann wartet auf eine Zustimmung`, await creditsBox.isVisible() && await creditsRoot.getAttribute('data-agree') === 'true');
    await shot('abspann-titel');
    const seen = new Set();
    for (let i = 0; i < 12; i++) {
      const key = await creditsRoot.getAttribute('data-key');
      seen.add(key);
      if (['station-altwald', 'station-finale', 'figures', 'people', 'thanks'].includes(key)) {
        const text = await creditsBox.innerText();
        if (key === 'people') check(`${mode} · alle zwölf Bewohner mit Namen`, await creditsBox.locator('.glim-credits-folk li').count() === 12
          && ['Hedda', 'Brannik', 'Lotte', 'Ole', 'Mira', 'Pim', 'Rosweth', 'Anselm', 'Gerda', 'Jorin', 'Selma', 'Fabius'].every((n) => text.includes(n)));
        if (key === 'figures') check(`${mode} · beide Figuren mit Namen`, text.includes('Du') && text.includes('Mara'));
        check(`${mode} · Abspannseite ${key} ohne Überlauf, Knöpfe mindestens 44 × 44`, await fits(creditsBox) && await targets('.glim-credits button') === 0);
        await shot(`abspann-${key.replace('station-', '')}`);
      }
      if (key === 'thanks') break;
      if (i === 1 && !touch) await page.keyboard.press('ArrowRight');
      else await activate(creditsBox.locator('[data-act="next"]'));
    }
    check(`${mode} · Abspann führt über alle Stationen bis zum Dank`, ['title', 'station-prolog', 'station-daemmermoor', 'figures', 'people', 'thanks'].every((k) => seen.has(k)),
      [...seen].join(' '));
    await activate(creditsBox.locator('[data-act="prev"]'));
    check(`${mode} · Zurück blättert`, await creditsRoot.getAttribute('data-key') === 'people');
    if (!touch) {
      await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
      check(`${mode} · Tab bleibt im Abspann`, await creditsBox.evaluate((el) => el.contains(document.activeElement)));
    }
    await activate(creditsBox.locator('[data-act="skip"]'));
    assert.deepEqual(await actions(), [{ kind: 'story.agree', payload: { chapterId: 'finale', stepId: 'abspann', purpose: 'step' } }]);
    check(`${mode} · Überspringen schließt und sendet genau eine Zustimmung`, !await creditsBox.isVisible());
    check(`${mode} · kein zweites automatisches Öffnen`, await page.evaluate(() => window.t.offer()) === false && (await actions()).length === 0);

    // Eigene Zustimmung liegt vor: das Tagebuch bietet den Abspann an, ohne neue Zustimmung
    await page.evaluate(() => { window.t.data.view.votes = { step: { a: true } }; window.t.open('chapter'); });
    check(`${mode} · Kapitelseite beim Abspann: noch einmal ansehen, kein Zustimmen-Knopf`, await at('credits').textContent() === 'Abspann noch einmal ansehen' && await at('agree').count() === 0);

    // 9 · Nach dem Finale: wiedersehen ohne Zustimmung, Verlauf mit Finale und Folgejahr
    await page.evaluate(() => {
      const t = window.t;
      t.data.records.story.finale = { step: 'frei', done: ['start', 'abspann'] };
      t.data.records.story.folgejahr = { step: 'frei', done: ['start'] };
      t.data.view = null;
      t.update();
    });
    await activate(at('tab-history'));
    check(`${mode} · Verlauf zeigt Finale und Folgejahr`, (await dialog.innerText()).includes('Über den Wolken · abgeschlossen') && (await dialog.innerText()).includes('Ein Jahr danach'));
    await activate(at('credits-history'));
    check(`${mode} · Wiedersehen öffnet den Abspann ohne ausstehende Zustimmung`, await creditsBox.isVisible() && await creditsRoot.getAttribute('data-agree') === 'false' && !await dialog.isVisible());
    if (touch) { for (let i = 0; i < 12 && await creditsRoot.getAttribute('data-key') !== 'thanks'; i++) await activate(creditsBox.locator('[data-act="next"]')); await activate(creditsBox.locator('[data-act="next"]')); }
    else await page.keyboard.press('Escape');
    check(`${mode} · Wiedersehen sendet keine Zustimmung`, !await creditsBox.isVisible() && (await actions()).length === 0);
    // Ein Ende über „Weiter ins Tal“ mit ausstehender Zustimmung sendet ebenfalls genau eine
    await page.evaluate(() => { window.t.data.records.story.finale = { step: 'abspann', done: ['start'] };
      window.t.data.view = { chapterId: 'finale', id: 'abspann', agree: 'step', votes: { step: { b: true } } }; window.t.open('chapter'); });
    await activate(at('credits'));
    for (let i = 0; i < 12 && await creditsRoot.getAttribute('data-key') !== 'thanks'; i++) await activate(creditsBox.locator('[data-act="next"]'));
    await activate(creditsBox.locator('[data-act="next"]'));
    const tail = await actions();
    check(`${mode} · „Weiter ins Tal“ sendet genau eine Zustimmung`, tail.length === 1 && tail[0].kind === 'story.agree' && !await creditsBox.isVisible());
    check(`${mode} · Seiten blättern ohne Eingabe von selbst weiter`, await page.evaluate(() => window.t.auto()) >= 2);

    metrics.screens.push({ mode, width, height });
    await page.evaluate(() => window.t.dispose());
    check(`${mode} · Abbau entfernt HUD, Tagebuch und Abspann`, await page.locator('.glim-hud, .glim-journal, .glim-credits').count() === 0);
    logs.push(...context.logs);
    await context.close();
  }
} catch (error) {
  logs.push(error.stack);
  process.exitCode = 1;
} finally {
  await browser.close();
  if (tallying.done(logs)) process.exitCode = 1;
  fs.writeFileSync(path.join(run.dir, 'browser.log'), tallying.lines.join('\n') + '\n');
  fs.writeFileSync(path.join(run.dir, 'messwerte.json'), JSON.stringify(metrics, null, 2) + '\n');
  console.log(run.id);
}
