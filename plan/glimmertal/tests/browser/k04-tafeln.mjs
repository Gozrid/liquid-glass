// k04-tafeln.mjs — Glimmertal, Korrekturen B11, B2 und B20 an den echten Tafeln, ein Profil, ohne Partie.
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8104 node plan/glimmertal/tests/browser/k04-tafeln.mjs
//
// Eine leere Seite lädt die Module dieser Arbeitskopie und hängt die Tafeln ein. Die Partie zu zweit prüft k04-partie.mjs.
import { BASE, assertServer, closeAll, launch, openContext, tally } from '../lib.mjs';

await assertServer();
const t = tally();
const logs = [];
const J = JSON.stringify;
const app = '/assets/js/os/store/apps/glimmer';
const browser = await launch();

async function blank() {
  const p = await openContext(browser, { width: 1024, height: 720 });
  p.page.setDefaultTimeout(8000);
  await p.page.route(`${BASE}/k04-probe`, (route) => route.fulfill({ contentType: 'text/html', body: `<!doctype html>
    <style>body{margin:0}.glim{position:relative;display:block;width:100vw;height:100dvh}</style><button id="davor">davor</button><main class="glim"></main><button id="danach">danach</button>` }));
  await p.page.goto(`${BASE}/k04-probe`);
  return p;
}
async function part(name, fn) {
  const p = await blank();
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

const failed = t.done(logs);
await closeAll(browser);
process.exit(failed ? 1 : 0);
