// Isolierte Browserprüfung für den Dorf-Dialog. GLIMMER_URL=http://127.0.0.1:8003 node plan/glimmertal/tests/browser/3u.mjs
import assert from 'node:assert/strict';
import path from 'node:path';
import { BASE, assertServer, launch, runDir } from '../lib.mjs';

await assertServer();
const run = runDir('3u');
const browser = await launch();
const url = BASE + '/plan/glimmertal/tests/browser/3u-pruefseite';
const errors = [];

async function setup(options) {
  const page = await browser.newPage(options);
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.route(url, (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: `
    <!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <body style="margin:0;background:#283c38"><button id="outside">Spielfläche</button><main></main>
    <script type="module">
    import { mountVillagePanel } from '/assets/js/os/store/apps/glimmer/ui/village.js';
    import { createBlocks } from '/assets/js/os/store/apps/glimmer/content/blocks.js';
    import { shopView } from '/assets/js/os/store/apps/glimmer/sim/trade.js';
    const blocks = createBlocks();
    const conversation = { id: 'rosweth', name: 'Rosweth', role: 'Gärtnerin',
      text: 'Heute duftet der Weg bis zur Tür.', reputation: 0,
      gift: { itemId: 'item.crop.carrot', text: 'Danke für die Möhre.' },
      quest: { title: 'Saatbeete vorbereiten', text: 'Bringt mir zwei Möhren.', stage: 'available',
        request: { itemId: 'item.crop.carrot', count: 2 },
        reward: { itemId: 'item.seed.mint', count: 3 } } };
    const share = { act: 'Blume an den Brunnen stecken', options: ['item.crop.marigold'], lend: { act: 'Rosweths Blume an den Brunnen stecken' }, mine: null, theirs: null, shared: false, old: false, missing: 'Es fehlt noch: von jeder eine Blume.' };
    const festival = { id: 'spring', name: 'Blütenfest', description: 'Trefft euch auf dem Dorfplatz.', here: true, share };
    const ctx = { state: { clock: { tick: 0 } }, world: { inBounds: () => true }, actor: { pos: [1,1,1] },
      config: { reach: 5, village: { personAt: (id) => ({ id, pos: [2,1,1] }) } } };
    const shop = shopView(ctx, 'rosweth');
    window.actions = [];
    window.keys = [];
    window.closes = 0;
    window.panel = mountVillagePanel(document.querySelector('main'), { blocks,
      onAct: (kind, payload) => window.actions.push({kind,payload}), onClose: () => window.closes++ });
    window.addEventListener('keydown', (event) => window.keys.push(event.key));
    window.view = { conversation, festival, shop, items: { 'item.crop.carrot': 2 }, coins: 200 };
    document.querySelector('#outside').focus();
    window.panel.open(window.view);
    </script>
    </body></html>` }));
  await page.goto(url);
  await page.getByRole('dialog', { name: 'Rosweth' }).waitFor();
  return page;
}

try {
  const desktop = await setup({ viewport: { width: 1100, height: 900 } });
  assert.ok(await desktop.getByText('Heute duftet der Weg bis zur Tür.').isVisible());
  await desktop.screenshot({ path: path.join(run.dir, 'desktop.png') });
  assert.equal(await desktop.evaluate(() => document.activeElement.textContent), 'Reden');
  await desktop.keyboard.press('Enter');
  await desktop.keyboard.press('Tab');
  await desktop.keyboard.press('Space');
  await desktop.keyboard.press('w');
  await desktop.getByRole('button', { name: 'Auftrag annehmen' }).click();
  await desktop.evaluate(() => {
    const { conversation } = window.view;
    window.panel.update({ conversation: { ...conversation, quest: { ...conversation.quest, stage: 'accepted' } } });
  });
  await desktop.getByRole('button', { name: 'Auftrag abschließen' }).click();
  assert.ok(await desktop.getByRole('button', { name: /Minzsaat/ }).isEnabled(), 'Minze ab Ruf 0 (H5)');
  assert.ok(await desktop.getByRole('button', { name: /Ab Ruf/ }).first().isDisabled());
  await desktop.getByRole('button', { name: /Möhrensaat/, exact: false }).click();
  await desktop.getByRole('button', { name: /^Kaufen ·/ }).click();
  await desktop.getByRole('button', { name: 'Verkaufen', exact: true }).click();
  await desktop.getByRole('button', { name: /Möhre.*2 im Inventar/ }).click();
  await desktop.getByRole('button', { name: /^Verkaufen ·/ }).click();
  // G21: Jede trägt etwas bei, danach steht da, was noch fehlt
  assert.ok(await desktop.getByText('Es fehlt noch: von jeder eine Blume.').isVisible());
  await desktop.getByRole('button', { name: /^Blume an den Brunnen stecken: / }).click();
  await desktop.evaluate(() => { const { festival } = window.view; window.panel.update({ festival: { ...festival, share: { ...festival.share, mine: 'item.crop.marigold', options: [], missing: 'Tom fehlt noch: eine Blume.' } }, notice: 'Die Blume steckt am Brunnen.' }); });
  assert.equal(await desktop.getByRole('status').textContent(), 'Die Blume steckt am Brunnen.');
  assert.ok(await desktop.getByText('Tom fehlt noch: eine Blume.').isVisible());
  assert.equal(await desktop.getByRole('button', { name: /Blume an den Brunnen stecken/ }).count(), 0);
  assert.deepEqual(await desktop.evaluate(() => window.actions), [
    { kind: 'village.talk', payload: { personId: 'rosweth' } },
    { kind: 'village.gift', payload: { personId: 'rosweth', itemId: 'item.crop.carrot' } },
    { kind: 'village.quest.accept', payload: { personId: 'rosweth' } },
    { kind: 'village.quest.complete', payload: { personId: 'rosweth' } },
    { kind: 'shop.buy', payload: { personId: 'rosweth', itemId: 'item.seed.carrot', count: 1 } },
    { kind: 'shop.sell', payload: { personId: 'rosweth', itemId: 'item.crop.carrot', count: 1 } },
    { kind: 'village.festival', payload: { itemId: 'item.crop.marigold' } },
  ]);
  await desktop.keyboard.press('Escape');
  assert.equal(await desktop.getByRole('dialog').count(), 0);
  assert.equal(await desktop.evaluate(() => document.activeElement.id), 'outside');
  assert.equal(await desktop.evaluate(() => window.closes), 1);
  assert.deepEqual(await desktop.evaluate(() => window.keys), []);
  await desktop.keyboard.press('w');
  assert.deepEqual(await desktop.evaluate(() => window.keys), ['w']);
  console.log('Desktop: Aktionen, Mengen, Ruf, Fokus, Tastatur und Status geprüft.');

  const mobile = await setup({ viewport: { width: 390, height: 720 }, hasTouch: true, isMobile: true });
  const box = await mobile.getByRole('dialog').boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 390 && box.y + box.height <= 720);
  await mobile.screenshot({ path: path.join(run.dir, 'touch.png') });
  await mobile.getByRole('button', { name: /Möhrensaat/, exact: false }).tap();
  await mobile.getByRole('button', { name: /^Kaufen ·/ }).tap();
  await mobile.evaluate(() => window.panel.update({ shop: { ...window.view.shop, closed: 'out_of_reach' } }));
  assert.ok(await mobile.getByText('Geht näher heran, um zu handeln.').isVisible());
  assert.equal(await mobile.getByRole('button', { name: /Möhrensaat/ }).count(), 0);
  await mobile.getByRole('button', { name: 'Dorf-Dialog schließen' }).tap();
  assert.equal(await mobile.getByRole('dialog').count(), 0);
  assert.deepEqual(await mobile.evaluate(() => window.actions), [
    { kind: 'shop.buy', payload: { personId: 'rosweth', itemId: 'item.seed.carrot', count: 1 } },
  ]);
  assert.deepEqual(errors, []);
  console.log('390 × 720: Dialog passt, Touch-Kauf und Schließen funktionieren, Entfernung aktualisiert. Keine Browserfehler.');
} finally {
  await browser.close();
}
