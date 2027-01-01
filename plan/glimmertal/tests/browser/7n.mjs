// 7N · Namen, Kleidung und Tageslänge — Prüftor im Browser:  node plan/glimmertal/tests/browser/7n.mjs
// Testseite browser/pages/7n.html hängt ui/avatar.js, ui/village.js, ui/start.js, render/figure.js und die Regel look.set dieser
// Arbeitskopie selbst zusammen (play.js gehört der Integration). Geprüft:
//   A Am Computer (1280 × 800): Figuren-Editor mit Namensfeld (ungültiger Name hält Speichern auf), gesperrte Kleidung mit Schloss,
//     Herkunft und Hinweis, nicht wählbar; Stück im Gepäck wählbar, Speichern durch die echte Regel öffnet es für die Welt;
//     gesperrtes Aussehen wird von der Regel abgelehnt; Andenken nach Kapitel offen. Dorfgespräch mit Anrede (mit und ohne
//     Namen, keine Platzhalter sichtbar), Kleidung im Laden. Startmenü: Wahl der Tageslänge, onNew meldet sie, Weltliste zeigt
//     sie. Namensschild über der Figur. Alle neuen Oberteile und Zubehörteile als Vorschau.
//   B Mit simuliertem Touch (390 × 844): Editor antippen (gesperrt → Hinweis, Gepäck → gewählt), Namen eingeben, Speichern;
//     Tageslänge antippen. Wahlknöpfe der Kleidung ≥ 44 px hoch.
//   Bildschirmfotos aller Zustände als JPEG im Laufordner.

import fs from 'node:fs';
import path from 'node:path';
import { BASE, WHERE, assertServer, launch, mod, openContext, closeAll, runDir, tally, sleep } from '../lib.mjs';
const { PEOPLE } = await import(mod('glimmer/content/people/index.js'));

await assertServer();
const run = runDir('7n');
const t = tally();
const logs = [];
const PAGE = `${BASE}/plan/glimmertal/tests/browser/pages/7n.html`;
const shots = [];
const shot = async (page, name) => {
  await sleep(500);
  const file = path.join(run.dir, name);
  await page.screenshot({ path: file, type: 'jpeg', quality: 80 }).catch(() => {});
  if (fs.existsSync(file)) shots.push(`${name} (${Math.round(fs.statSync(file).size / 1024)} KB)`);
};
async function open(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.glimReady === true, null, { timeout: 15000 });
}
const btn = (field, value) => `[data-view="avatar"] [data-field="${field}"] [data-value="${value}"]`;
const attr = (page, sel, name) => page.locator(sel).getAttribute(name);
const text = (page, sel) => page.locator(sel).innerText();
const debug = (page) => page.evaluate(() => glim.debug());
const result = (page) => page.evaluate(() => glim.result);
const WESTE = { items: { 'item.wear.weste': 1 } };

const browser = await launch();
try {
  // ---------- A: Computer ----------
  {
    const { page, logs: l, close } = await openContext(browser, { width: 1280, height: 800, tag: 'A: ' });
    await open(page);

    // A1 Editor: Namensfeld, gesperrt, Gepäck
    const mounted = await page.evaluate((inv) => glim.avatar({ inventory: inv }), WESTE);
    t.check('A1 Editor mit Figurenvorschau', mounted.preview === 'figure', mounted.preview);
    t.check('A1 Namensfeld da', await page.locator('[data-view="avatar"] input[data-field="name"]').count() === 1);
    t.check('A1 Zubehör-Gruppe da', await page.locator('[data-view="avatar"] [data-field="extra"]').count() === 1);
    t.check('A1 Strickjacke gesperrt (Schloss, aria-disabled)', await attr(page, btn('top', 'strickjacke'), 'data-lock') === 'locked'
      && await attr(page, btn('top', 'strickjacke'), 'aria-disabled') === 'true');
    t.check('A1 Grundteile frei', await attr(page, btn('top', 'hemd'), 'data-lock') === null && await attr(page, btn('topColor', 11), 'data-lock') === null);
    t.check('A1 Weste im Gepäck wählbar', await attr(page, btn('top', 'weste'), 'data-lock') === 'carried');
    t.check('A1 neue Farben gesperrt', await attr(page, btn('topColor', 12), 'data-lock') === 'locked' && await attr(page, btn('bottomColor', 15), 'data-lock') === 'locked'
      && await attr(page, btn('topColor', 16), 'data-lock') === 'locked' && await attr(page, btn('bottomColor', 16), 'data-lock') === 'locked');
    const locks = await text(page, '[data-view="avatar"] [data-locks="top"]');
    t.check('A1 Gruppe nennt Herkunft', /Webstuhl: 3 Wolle/.test(locks) && /Andenken an das Finale/.test(locks), locks.slice(0, 90));
    const lockedCount = (await debug(page)).locked.length;
    t.check('A1 Zahl gesperrter Knöpfe', lockedCount === 5 + 18 + 7, `${lockedCount}`);   // 5 Oberteile (Weste liegt im Gepäck), je 9 Farben oben/unten (mit Abendrot, G22, und Fabius’ vier Einzelfarben, G25), 7 Zubehör
    await page.click(btn('top', 'strickjacke'), { force: true });   // aria-disabled: Playwright wartet sonst
    const after = await debug(page);
    const hint = await text(page, '[data-view="avatar"] .glim-av-hint');
    t.check('A1 Klick auf Gesperrtes wählt nicht', after.look.top === 'hemd' || after.look.top !== 'strickjacke', after.look.top);
    t.check('A1 Hinweis nennt den Weg', /Strickjacke ist noch nicht freigeschaltet\. Webstuhl/.test(hint), hint);
    await shot(page, 'a1-editor-gesperrt.jpg');

    // Name: ungültig hält auf, gültig geht
    const name = page.locator('[data-view="avatar"] input[data-field="name"]');
    await name.fill('A&B');
    t.check('A1 ungültiger Name: Hinweis und Speichern aus', (await debug(page)).nameError !== ''
      && await page.locator('[data-view="avatar"] [data-act="save"]').isDisabled(), (await debug(page)).nameError);
    await shot(page, 'a1-name-ungueltig.jpg');
    await name.fill('  Lena ');
    t.check('A1 gültiger Name übernommen (bereinigt)', (await debug(page)).look.name === 'Lena' && !await page.locator('[data-view="avatar"] [data-act="save"]').isDisabled());
    await page.click(btn('top', 'weste'));
    t.check('A1 Weste gewählt', (await debug(page)).look.top === 'weste');
    const carried = await text(page, '[data-view="avatar"] .glim-av-hint');
    t.check('A1 Hinweis zum Gepäck', /Weste liegt in deinem Gepäck/.test(carried), carried);
    await page.click(btn('extra', 'strohhut'), { force: true });
    t.check('A1 gesperrter Strohhut nicht gewählt', (await debug(page)).look.extra === undefined);
    await shot(page, 'a1-editor-weste.jpg');
    await page.click('[data-view="avatar"] [data-act="save"]');
    const saved = await result(page);
    t.check('A1 Regel nimmt an, öffnet Weste und nimmt sie aus dem Gepäck', saved && saved.reject === null
      && saved.written.join() === 'look.a,inventory.a,wardrobe.main' && saved.open.includes('top.weste'), JSON.stringify(saved));
    t.check('A1 Name im Aussehen gespeichert', saved?.look?.name === 'Lena');

    // A2 nach dem Kauf: Weste offen ohne Gepäck, Strickjacke weiter zu
    const records = await page.evaluate(() => glim.records);
    t.check('A2 Gepäck leer, Kleiderschrank geschrieben', !records.inventory.a.items['item.wear.weste'] && records.wardrobe.main.open.join() === 'top.weste');
    await page.evaluate((r) => glim.avatar({ records: r }), records);
    t.check('A2 Weste offen nach Kauf', await attr(page, btn('top', 'weste'), 'data-lock') === null);
    t.check('A2 Name steht im Feld', await name.inputValue() === 'Lena');
    t.check('A2 Strickjacke weiter gesperrt', await attr(page, btn('top', 'strickjacke'), 'data-lock') === 'locked');

    // A3 die Regel lehnt Gesperrtes ab (Editor sieht es als getragen, die Welt hat es nicht)
    await page.evaluate(() => glim.avatar({ look: { body: 'mittel', skin: 2, hair: 'kurz', hairColor: 1, eyes: 0, top: 'mantel', topColor: 0, bottomColor: 1 } }));
    await page.click('[data-view="avatar"] [data-act="save"]');
    const rejected = await result(page);
    t.check('A3 look.set lehnt gesperrten Mantel ab', rejected?.reject === 'locked', JSON.stringify(rejected));

    // A4 Andenken: Prolog abgeschlossen → Fliegerbrille offen, Blattkranz zu
    await page.evaluate(() => glim.avatar({ records: { story: { prolog: { step: 'frei', done: [] } } } }));
    t.check('A4 Fliegerbrille nach dem Prolog offen', await attr(page, btn('extra', 'fliegerbrille'), 'data-lock') === null);
    t.check('A4 Blattkranz noch gesperrt', await attr(page, btn('extra', 'blattkranz'), 'data-lock') === 'locked');
    await page.click(btn('extra', 'fliegerbrille'));
    await page.click('[data-view="avatar"] [data-act="save"]');
    const keep = await result(page);
    t.check('A4 Andenken angenommen ohne Gegenstand', keep?.reject === null && keep.look.extra === 'fliegerbrille' && keep.written.join() === 'look.a', JSON.stringify(keep));

    // A5 Dorfgespräch mit Anrede
    await page.evaluate(() => glim.village('pim', { a: 'Lena', b: 'Tom' }));
    const hello = await text(page, '[data-view="village"] [data-talk="pim"]');
    t.check('A5 Gruß beim Ansprechen nennt die Fragende', hello.startsWith('Lena! Schnell'), hello.slice(0, 40));
    const said = (id) => ({ personId: id, text: PEOPLE.find((p) => p.id === id).greeting, tick: 0 });      // nach „Reden“ steht dort der Satz von heute (G8)
    const pim = await page.evaluate((talk) => glim.village('pim', { a: 'Lena', b: 'Tom' }, { talk }), said('pim'));
    const talk = await text(page, '[data-view="village"] [data-talk="pim"]');
    const panel = await text(page, '[data-view="village"]');
    t.check('A5 Gespräch nennt die Fragende', talk.startsWith('Lena! Ich kann'), talk.slice(0, 40));
    t.check('A5 Auftrag nennt beide', panel.includes('Habt ihr zwei Möhren, Lena und Tom?'), pim.quest?.text);
    t.check('A5 keine Platzhalter sichtbar', !/[{}@&|]/.test(panel));
    await shot(page, 'a5-dorf-anrede.jpg');
    await page.evaluate((talk) => glim.village('pim', {}, { talk }), said('pim'));
    const plain = await text(page, '[data-view="village"]');
    t.check('A5 ohne Namen grammatisch', plain.includes('Ich kann bis zur anderen Seite') && plain.includes('Habt ihr zwei Möhren?') && !/[{}@&|]/.test(plain));
    await shot(page, 'a5-dorf-ohne-namen.jpg');
    await page.evaluate((talk) => glim.village('fabius', { a: 'Lena', b: 'Tom' }, { talk }), said('fabius'));
    const fab = await text(page, '[data-view="village"]');
    t.check('A5 Fabius spricht mit Namen an', fab.includes('Ah, Lena! Ich bin am dritten'));
    t.check('A5 Kleidung im Laden mit Hinweis', await page.locator('[data-view="village"] [data-wear="new"]').count() >= 2 && fab.includes('im Figuren-Editor anziehen'), fab.match(/Weste[^\n]*/)?.[0]);
    await shot(page, 'a5-laden-kleidung.jpg');

    // A6 Startmenü: Tageslänge
    await page.evaluate(() => glim.start([{ worldId: 'w1', name: 'Alter Hof', savedAt: 1764950400000 }, { worldId: 'w2', name: 'Kurzer Hof', savedAt: 1765036800000, dayLength: 10 }]));
    t.check('A6 Weltliste zeigt abweichende Tageslänge', await page.locator('[data-world="w2"] [data-day-length="10"]').innerText() === 'Spieltag: 10 Minuten'
      && await page.locator('[data-world="w1"] [data-day-length]').count() === 0);
    await page.click('[data-way="open"]');
    t.check('A6 drei Wahlknöpfe, 14 vorgewählt', await page.locator('[data-field="day-length"] [role="radio"]').count() === 3
      && await attr(page, '[data-day-length="14"][role="radio"]', 'aria-checked') === 'true');
    await page.click('[data-day-length="20"][role="radio"]');
    t.check('A6 20 gewählt', await attr(page, '[data-day-length="20"][role="radio"]', 'aria-checked') === 'true' && await attr(page, '[data-day-length="14"][role="radio"]', 'aria-checked') === 'false');
    await shot(page, 'a6-start-tageslaenge.jpg');
    await page.locator('[data-field="world-name"]').fill('Langer Hof');
    await page.click('[data-act="create"]');
    const calls = await page.evaluate(() => glim.calls.splice(0));
    t.check('A6 onNew meldet Name und Tageslänge', JSON.stringify(calls) === JSON.stringify([['new', 'Langer Hof', { dayLength: 20 }]]), JSON.stringify(calls));
    await page.click('[data-way="open"]');
    await page.keyboard.press('Escape').catch(() => {});
    await page.evaluate(() => glim.start([]));
    await page.click('[data-way="open"]');
    await page.click('[data-act="create"]');
    const plainCalls = await page.evaluate(() => glim.calls.splice(0));
    t.check('A6 ohne Wahl: 14 Minuten', JSON.stringify(plainCalls) === JSON.stringify([['new', 'Unser Hof', { dayLength: 14 }]]), JSON.stringify(plainCalls));

    // A7 Namensschild über der Figur der Partnerin
    const geo = await page.evaluate(() => glim.nametag('Tom'));
    await sleep(300);
    const tag = await page.evaluate(() => {
      const el = document.querySelector('[data-view="nametag"]');
      const c = document.querySelector('.n7-figure').getBoundingClientRect();
      const b = el.getBoundingClientRect();
      return { text: el.textContent, hidden: el.hidden, centre: Math.abs((b.left + b.right) / 2 - (c.left + c.right) / 2), above: b.bottom <= c.top + 10 };
    });
    t.check('A7 Schild zeigt den Namen über der Figur', tag.text === 'Tom' && !tag.hidden && tag.centre < 2 && tag.above, JSON.stringify(tag));
    t.check('A7 screenOf: Mitte und hinter der Kamera', geo.centre && Math.abs(geo.centre[0] - 400) < 0.5 && Math.abs(geo.centre[1] - 300) < 0.5 && geo.behind === null, JSON.stringify(geo));
    await shot(page, 'a7-namensschild.jpg');

    // A8 alle neuen Teile (frische Seite: 13 Vorschauen, Chromium hält höchstens 16 WebGL-Kontexte)
    await open(page);
    const n = await page.evaluate(() => glim.gallery());
    t.check('A8 Vorschauen der neuen Teile', n === 13, `${n}`);
    await sleep(800);
    await shot(page, 'a8-neue-kleidung.jpg');
    logs.push(...l);
    await close();
  }

  // ---------- B: simulierter Touch ----------
  {
    const { page, logs: l, close } = await openContext(browser, { width: 390, height: 844, hasTouch: true, tag: 'B: ' });
    await open(page);
    await page.evaluate((inv) => glim.avatar({ inventory: inv }), WESTE);
    await page.locator(btn('top', 'mantel')).scrollIntoViewIfNeeded();
    await page.tap(btn('top', 'mantel'), { force: true });
    const hint = await text(page, '[data-view="avatar"] .glim-av-hint');
    t.check('B1 Antippen von Gesperrtem: nicht gewählt, Hinweis', (await debug(page)).look.top !== 'mantel' && /Mantel ist noch nicht freigeschaltet/.test(hint), hint);
    await shot(page, 'b1-touch-gesperrt.jpg');
    await page.tap(btn('top', 'weste'));
    t.check('B1 Antippen der Weste wählt sie', (await debug(page)).look.top === 'weste');
    const sizes = await page.evaluate(() => [...document.querySelectorAll('[data-view="avatar"] [data-field="top"] button, [data-view="avatar"] [data-field="extra"] button')]
      .map((b) => { const r = b.getBoundingClientRect(); return [b.dataset.value, Math.round(r.width), Math.round(r.height)]; }).filter(([, w, h]) => w < 44 || h < 44));
    t.check('B1 Kleidungsknöpfe ≥ 44 × 44', sizes.length === 0, JSON.stringify(sizes.slice(0, 5)));
    const wide = await page.evaluate(() => document.querySelector('[data-view="avatar"]').scrollWidth <= innerWidth + 1);
    t.check('B1 Editor ohne seitliches Rollen', wide);
    const name = page.locator('[data-view="avatar"] input[data-field="name"]');
    await name.scrollIntoViewIfNeeded();
    await name.tap();
    await name.fill('Zoë');
    await shot(page, 'b1-touch-name.jpg');
    await page.locator('[data-view="avatar"] [data-act="save"]').scrollIntoViewIfNeeded();
    await page.tap('[data-view="avatar"] [data-act="save"]');
    const saved = await result(page);
    t.check('B1 Speichern per Tipp: Name und Weste angenommen', saved?.reject === null && saved.look.name === 'Zoë' && saved.open.includes('top.weste'), JSON.stringify(saved));

    await page.evaluate((talk) => glim.village('lotte', { a: 'Zoë', b: 'Tom' }, { talk }), { personId: 'lotte', text: PEOPLE.find((p) => p.id === 'lotte').greeting, tick: 0 });
    const lotte = await text(page, '[data-view="village"] [data-talk="lotte"]');
    t.check('B2 Dorfgespräch mit Anrede am Handy', lotte.includes('beim Kneten helfen, Zoë.'), lotte);
    await shot(page, 'b2-touch-dorf.jpg');

    await page.evaluate(() => glim.start([]));
    await page.tap('[data-way="open"]');
    await page.tap('[data-day-length="10"][role="radio"]');
    t.check('B3 Tageslänge per Tipp', await attr(page, '[data-day-length="10"][role="radio"]', 'aria-checked') === 'true');
    const day = await page.evaluate(() => [...document.querySelectorAll('[data-field="day-length"] [role="radio"]')].map((b) => b.getBoundingClientRect()).every((r) => r.height >= 44 && r.width >= 44));
    t.check('B3 Wahlknöpfe ≥ 44 × 44', day);
    await shot(page, 'b3-touch-tageslaenge.jpg');
    await page.tap('[data-act="create"]');
    const calls = await page.evaluate(() => glim.calls.splice(0));
    t.check('B3 onNew mit 10 Minuten', JSON.stringify(calls) === JSON.stringify([['new', 'Unser Hof', { dayLength: 10 }]]), JSON.stringify(calls));
    logs.push(...l);
    await close();
  }
} catch (err) {
  t.check('Ablauf ohne Ausnahme', false, `${err.message}\n${err.stack?.split('\n').slice(1, 4).join('\n')}`);
} finally {
  await closeAll(browser);
}

t.note(`Bildschirmfotos (${shots.length}): ${shots.join(', ')}`);
t.note(`Laufordner: ${path.relative(path.join(run.dir, '../../../../..'), run.dir)} · Quelle ${WHERE} · ${BASE}`);
const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'ausgabe.txt'), `${t.lines.join('\n')}\n`);
process.exit(failed ? 1 : 0);
