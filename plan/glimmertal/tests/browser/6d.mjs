// 6D · Folgejahr im Dorf-Dialog: echte Simulation, echtes Lindhain und die ausgelieferte Tafel auf einer Prüfseite.
// Desktop: Lottes Nebengeschichte mit Tastatur und Maus bis zur Belohnung, danach das Fest des Folgejahrs.
// Touch: Selmas Nebengeschichte bis zur Belohnung. Das Kapitel finale (6FIN) wird durch den vereinbarten Stand ersetzt.
//   GLIMMER_URL=http://127.0.0.1:8025 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/6d.mjs
import fs from 'node:fs';
import path from 'node:path';
import { BASE, WHERE, assertServer, launch, runDir, tally } from '../lib.mjs';

await assertServer();
const run = runDir('6d');
const t = tally();
const browser = await launch();
const url = BASE + '/plan/glimmertal/tests/browser/6d-pruefseite';
const logs = [];
const G = '/assets/js/os/store/apps/glimmer';

const PAGE = `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<body style="margin:0"><div class="glim" style="position:fixed;inset:0"><button id="outside">Spielfläche</button></div>
<script type="module">
import '${G}/ui/theme.js';
import { mountVillagePanel } from '${G}/ui/village.js';
import { reasonText } from '${G}/ui/hud.js';
import { WORLD, STORY_CHAPTERS, blockTable, worldPlaces, worldStart } from '${G}/content/catalog.js';
import { PEOPLE } from '${G}/content/people/index.js';
import folgejahr from '${G}/content/chapters/folgejahr.js';
import { createWorld } from '${G}/world/chunks.js';
import { BODY, moveBody, raycast } from '${G}/world/collision.js';
import { createVillage, villageRules, villageConversation, villageFestival, festShare } from '${G}/sim/village.js';
import { withStory } from '${G}/sim/story.js';
import { shopView } from '${G}/sim/trade.js';
import { createSimulation, baseRules } from '${G}/sim/actions.js';
import { newWorld } from '${G}/state.js';
import { tickAt } from '${G}/sim/clock.js';

const params = new URLSearchParams(location.search);
const after = params.get('finale') !== 'offen';
const blocks = blockTable();
const market = { placeId: 'lindhain', anchorId: 'market' };
const finale = { format: 2, id: 'finale', name: 'Über den Wolken', requires: 'daemmermoor',
  world: { name: 'Über den Wolken', seed: 1, places: [], startItems: {}, abilities: [] },
  steps: [{ id: 'abspann', title: 'Abspann', text: { both: 'Ersatz' }, mark: market, agree: 'step', when: null, next: 'frei' },
    { id: 'frei', title: 'Frei', text: { both: 'Ersatz' }, when: null, next: null }] };
const chapters = { ...STORY_CHAPTERS, finale, folgejahr };
const story = Object.fromEntries(Object.values(chapters).map((c) => [c.id,
  c.id === 'folgejahr' ? { step: 'jahr', done: [] } : { step: c.steps.at(-1).id, done: c.steps.slice(0, -1).map((s) => s.id) }]));
if (!after) story.finale = { step: 'abspann', done: ['start'] };
const start = worldStart({ startItems: { 'item.flour': 3, 'block.plank': 8 } });
let state = newWorld({ ...WORLD, ...start, places: worldPlaces(), tick: tickAt(3, 10), seed: 277, records: { ...start.records, story } });
state.records.villageReputation = Object.fromEntries(PEOPLE.map(({ id }) => [id, { value: 5 }]));
const ids = Object.keys(state.actors).sort((a, b) => state.actors[a].slot - state.actors[b].slot);
let sim, village, world, n = 0, panelPerson;
let notice = '';
function load(next) {
  world = createWorld({ meta: next, places: next.places, blocks });
  village = createVillage({ world, places: next.places, records: () => sim.readState().records });
  const anchors = new Map(world.anchors().map((a) => [a.placeId + '/' + a.id, a.pos]));
  const rules = withStory({ ...baseRules, ...villageRules }, chapters, { anchor: (p, a) => anchors.get(p + '/' + a) ?? null });
  sim = createSimulation({ world, state: next, rules, physics: { BODY, moveBody, raycast }, config: { ...WORLD.config, village } });
}
load(state);
function data() {
  const s = sim.readState();
  const tick = s.clock.tick;
  const st = { records: s.records, clock: { tick } };
  const festival = villageFestival(tick, s.records);
  const conversation = panelPerson ? villageConversation(st, panelPerson, ids[0]) : null;
  return {
    conversation, festival: festival && { ...festival, here: true, share: festShare(s, ids[0]) },
    shop: panelPerson ? shopView({ state: st, world, actor: s.actors[ids[0]], config: { ...WORLD.config, village } }, panelPerson) : null,
    items: s.records.inventory[ids[0]].items, coins: s.records.purse?.main?.coins ?? 0, notice,
  };
}
const panel = mountVillagePanel(document.querySelector('.glim'), { blocks,
  onAct(kind, payload) {
    const out = sim.submitAction({ actorId: ids[0], actionId: ++n, kind, payload });
    window.results.push({ kind, payload, accepted: out.result.accepted, reason: out.result.reason ?? null });
    notice = out.result.accepted ? '' : out.result.reason === 'locked' ? 'Dafür braucht ihr mehr Ruf.' : reasonText(out.result.reason);
    panel.update(data());
  },
  onClose: () => { window.closes++; } });
window.results = [];
window.closes = 0;
window.game = {
  ids,
  state: () => sim.readState(),
  /** Figuren neben eine Person oder an den Markt stellen, wahlweise zu einer anderen Zeit. far: Figur 2 bleibt weg. */
  stand(personId, { tick, far = false } = {}) {
    const next = sim.readState();
    if (tick !== undefined) next.clock.tick = tick;
    const pos = personId ? village.personAt(personId, next.clock.tick, next.records).pos : village.marketAt().map((v, i) => i === 1 ? v : v + 0.5);
    next.actors[ids[0]].pos = [pos[0] + 0.4, pos[1], pos[2]];
    next.actors[ids[1]].pos = far ? [pos[0] + 30, pos[1], pos[2]] : [pos[0] - 0.4, pos[1], pos[2]];
    load(next);
    if (panel.isOpen()) panel.update(data());
  },
  open(personId) {
    panelPerson = personId;
    notice = '';
    document.querySelector('#outside').focus();
    panel.open(data());
  },
  tickAt,
  /** Die zweite Figur trägt etwas bei, wie am anderen Gerät. */
  second() { const { result } = sim.submitAction({ actorId: ids[1], actionId: ++n, kind: 'village.festival', payload: {} }); panel.update(data()); return result.accepted; },
};
window.ready = true;
</script></body></html>`;

async function setup(options, query = '') {
  const page = await browser.newPage(options);
  page.on('pageerror', (err) => logs.push(err.message));
  page.on('console', (msg) => { if (msg.type() === 'error') logs.push(msg.text()); });
  await page.route(url + '*', (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGE }));
  await page.goto(url + query);
  await page.waitForFunction(() => window.ready === true);
  return page;
}
const shot = (page, name) => page.screenshot({ path: path.join(run.dir, name + '.png') });
const side = (page) => page.evaluate((personId) => window.game.state().records.sideStory?.[personId] ?? null, 'lotte');
const items = (page, slot = 0) => page.evaluate((s) => window.game.state().records.inventory[window.game.ids[s]].items, slot);

try {
  // Vor dem Finale: keine Karte, kein Fest des Folgejahrs.
  const early = await setup({ viewport: { width: 1100, height: 900 } }, '?finale=offen');
  await early.evaluate(() => { window.game.stand('lotte'); window.game.open('lotte'); });
  await early.getByRole('dialog', { name: 'Lotte' }).waitFor();
  t.check('vor dem Finale: keine Nebengeschichte im Gespräch', await early.locator('.glim-village-side').count() === 0);
  // Seit G22 beginnt Pims Geschichte schon nach dem Prolog
  await early.evaluate(() => { window.game.stand('pim'); window.game.open('pim'); });
  t.check('vor dem Finale: Pims Nebengeschichte ist schon offen', await early.locator('.glim-village-side').getByText('Glimmer Zwei').isVisible());
  await early.evaluate(() => { window.game.stand(null, { tick: window.game.tickAt(12, 12) }); window.game.open(null); });
  t.check('vor dem Finale: Blütenfest in der bisherigen Fassung', await early.getByText('Blütenfest', { exact: true }).isVisible()
    && await early.locator('[data-after="true"]').count() === 0);
  await early.close();

  // Desktop: Lotte, drei Schritte mit Tastatur und Maus.
  const desk = await setup({ viewport: { width: 1100, height: 900 } });
  await desk.evaluate(() => { window.game.stand('lotte'); window.game.open('lotte'); });
  await desk.getByRole('dialog', { name: 'Lotte' }).waitFor();
  const card = desk.locator('.glim-village-side');
  t.check('Nebengeschichte erscheint mit Titel und Schritt 1 von 3', await card.getByText('Ein Brot für alle').isVisible()
    && await card.getByText('Schritt 1 von 3').isVisible());
  await shot(desk, 'desktop-1-gespraech');
  t.check('Fokus beginnt auf „Reden“', await desk.evaluate(() => document.activeElement.textContent) === 'Reden');
  for (let i = 0; i < 6 && await desk.evaluate(() => document.activeElement.textContent) !== 'Zuhören'; i++) await desk.keyboard.press('Tab');
  await desk.keyboard.press('Enter');
  await desk.waitForFunction(() => window.game.state().records.sideStory?.lotte?.step === 'mehl');
  t.check('Tastatur: „Zuhören“ führt Schritt 1 aus', (await side(desk)).done.join() === 'teig');
  t.check('Antwort steht im Gespräch', await desk.getByText('Zum Dank backe ich ein Brot').isVisible());
  t.check('Fokus bleibt auf der Nebengeschichte', await desk.evaluate(() => document.activeElement.textContent) === 'Übergeben');
  await desk.getByRole('button', { name: 'Übergeben' }).click();
  await desk.waitForFunction(() => window.game.state().records.sideStory?.lotte?.step === 'tragen');
  t.check('Maus: drei Mehl übergeben', !(await items(desk))['item.flour']);
  // „Das Tal leuchtet“ endet mit dem ersten Gespräch (G22)
  t.check('ohne Gespräch bleibt das Folgejahr am Anfang', await desk.evaluate(() => window.game.state().records.story.folgejahr.step) === 'jahr');
  await desk.getByRole('button', { name: 'Reden', exact: true }).click();
  await desk.waitForFunction(() => window.game.state().records.story.folgejahr.step === 'geschichten');
  await desk.evaluate(() => window.game.stand('lotte', { far: true }));
  await desk.getByRole('button', { name: 'Mit anpacken' }).click();
  await desk.getByRole('status').filter({ hasText: 'Zu weit weg.' }).waitFor();
  t.check('gemeinsamer Gang ohne zweite Figur: Hinweis, kein Fortschritt', (await side(desk)).step === 'tragen');
  await shot(desk, 'desktop-2-gemeinsam');
  await desk.evaluate(() => window.game.stand('lotte'));
  await desk.getByRole('button', { name: 'Mit anpacken' }).click();
  await desk.waitForFunction(() => window.game.state().records.sideStory?.lotte?.reward);
  const reward = (await items(desk))['item.food.strawberry_cake'];
  t.check('Belohnung 2 × Erdbeerkuchen einmal erhalten', reward === 2, String(reward));
  t.check('Karte zeigt den Abschluss', await card.getByText('Abgeschlossen · Belohnung 2 × Erdbeerkuchen erhalten').isVisible()
    && await card.getByRole('button').count() === 0);
  await shot(desk, 'desktop-3-belohnung');

  // Fest des Folgejahrs am Markt.
  await desk.evaluate(() => { window.game.stand(null, { tick: window.game.tickAt(12, 12) }); window.game.open(null); });
  await desk.getByRole('dialog', { name: 'Blütenfest im Glimmerlicht' }).waitFor();
  t.check('Folgejahr-Fest mit gemeinsamer Gabe angeboten', await desk.getByText('Gemeinsame Gabe: je 3 × Erdbeersaat für euch beide').isVisible());
  await shot(desk, 'desktop-4-fest');
  await desk.getByRole('button', { name: 'Rosweths Blume an den Brunnen stecken' }).click();
  await desk.getByText('fehlt noch: eine Blume.').waitFor();
  t.check('G21: mit einem Beitrag gibt es die Gabe noch nicht', await desk.getByText('Gemeinsame Gabe: je 3 × Erdbeersaat für euch beide').isVisible());
  await shot(desk, 'desktop-4-fest-eine-fehlt');
  t.check('G21: die andere trägt etwas bei', await desk.evaluate(() => window.game.second()));
  await desk.getByText('Gemeinsame Gabe erhalten: je 3 × Erdbeersaat').waitFor();
  const [mine, theirs] = [await items(desk, 0), await items(desk, 1)];
  t.check('beide Figuren haben die Gabe einmal', mine['item.seed.strawberry'] === 3 && theirs['item.seed.strawberry'] === 3);
  t.check('Vermerk fest.spring steht einmal', (await desk.evaluate(() => window.game.state().records.story.folgejahr.done)).join() === 'jahr,fest.spring');
  t.check('danach kein zweites Mitfeiern', await desk.getByText('Ihr habt zusammen gefeiert.').isVisible()
    && await desk.locator('[data-key^="village.festival:"]').count() === 0);
  await shot(desk, 'desktop-5-fest-gefeiert');
  await desk.keyboard.press('Escape');
  t.check('Escape schließt den Dialog', await desk.getByRole('dialog').count() === 0 && await desk.evaluate(() => window.closes) === 1);
  await desk.close();

  // Touch: Selma, Gespräch und gemeinsamer Gang bis zur Belohnung.
  const touch = await setup({ viewport: { width: 390, height: 720 }, hasTouch: true, isMobile: true });
  await touch.evaluate(() => { window.game.stand('selma'); window.game.open('selma'); });
  await touch.getByRole('dialog', { name: 'Selma' }).waitFor();
  const box = await touch.getByRole('dialog').boundingBox();
  t.check('Dialog passt auf 390 × 720', box.x >= 0 && box.x + box.width <= 390 && box.y + box.height <= 720);
  await touch.locator('.glim-village-side').scrollIntoViewIfNeeded();
  await shot(touch, 'touch-1-gespraech');
  await touch.getByRole('button', { name: 'Reden', exact: true }).tap();
  await touch.getByRole('button', { name: 'Zuhören' }).tap();
  await touch.waitForFunction(() => window.game.state().records.sideStory?.selma?.step === 'zeigen');
  await touch.locator('.glim-village-side').scrollIntoViewIfNeeded();
  await shot(touch, 'touch-2-gang');
  await touch.getByRole('button', { name: 'Auf die Karte zeigen' }).tap();
  await touch.waitForFunction(() => window.game.state().records.sideStory?.selma?.reward);
  t.check('Touch: Belohnung 4 × Glas erhalten', (await items(touch))['block.glass'] === 4);
  await touch.locator('.glim-village-side').scrollIntoViewIfNeeded();
  await shot(touch, 'touch-3-belohnung');
  t.check('Touch: Story-Stand des Folgejahrs rückt vor', await touch.evaluate(() => window.game.state().records.story.folgejahr.step) === 'geschichten');
  await touch.getByRole('button', { name: 'Dorf-Dialog schließen' }).tap();
  t.check('Touch: Schließen', await touch.getByRole('dialog').count() === 0);
  const results = await touch.evaluate(() => window.results);
  t.check('Touch: genau drei angenommene Aktionen', results.length === 3 && results.every((r) => r.accepted), JSON.stringify(results));
  await touch.close();
} catch (err) {
  t.check('Ablauf ohne Ausnahme', false, err.stack?.split('\n').slice(0, 3).join(' | '));
} finally {
  await browser.close();
}
const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'browser.txt'), [`Lauf ${run.id} · ${BASE} · Arbeitskopie ${WHERE}`, ...t.lines].join('\n') + '\n');
process.exit(failed ? 1 : 0);
