// 7M · Karte und Geschichte: Kartenbild der besuchten Flächen, eigene Markierungen über zwei Profile, Dorfausblick,
// Inschriften und Leuchten der Steinhälften – am Desktop und mit simuliertem Touch.
// Seite: browser/pages/7m.html. Jede Runde öffnet zwei Kontexte (zwei Profile): Gastgeberin (?role=host) mit Simulation und
// Systemen, Gast (?role=guest) spielt die Deltas ein. Die Prüfung reicht Deltas und Aktionen weiter wie die Verbindung.
// Messwerte: Zeit bis zum fertigen Kartenbild (auch mit vierfach gedrosselter CPU als Tablet), längste Pause zwischen zwei
// Bildern beim Zeichnen, Dauer des Öffnens, Bytes der besuchten Flächen und Revisionen sys.map nach einem Rundgang.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { assertServer, BASE, launch, openContext, runDir, tally } from '../lib.mjs';

await assertServer();
const run = runDir('7m');
const tallying = tally();
const browser = await launch({ headless: true });
const logs = [];
const metrics = { platform: `${process.platform} ${process.arch}`, node: process.version, browser: browser.version(), rounds: [] };
const check = (name, value, extra = '') => assert.ok(tallying.check(name, value, extra), name);
const url = (role) => `${BASE}/plan/glimmertal/tests/browser/pages/7m.html?role=${role}`;

async function open(width, height, touch, role, tag) {
  const context = await openContext(browser, { width, height, hasTouch: touch, tag });
  await context.page.goto(url(role));
  await context.page.waitForFunction(() => window.t?.role);
  return context;
}

/** Deltas der Gastgeberin zum Gast, Aktionen des Gasts zur Gastgeberin, bis nichts mehr unterwegs ist. */
async function relay(host, guest) {
  for (let i = 0; i < 6; i++) {
    const fromGuest = await guest.page.evaluate(() => window.t.take().actions);
    for (const action of fromGuest) await host.page.evaluate((a) => window.t.actFor(a), action);
    const { deltas } = await host.page.evaluate(() => window.t.take());
    if (deltas.length) assert.equal(await guest.page.evaluate((d) => window.t.apply(d), deltas), true, 'Gast spielt die Deltas ein');
    if (!fromGuest.length && !deltas.length) return;
  }
}
const same = async (host, guest) => (await host.page.evaluate(() => JSON.stringify(window.t.state())))
  === (await guest.page.evaluate(() => JSON.stringify(window.t.state())));

/** Rundgang durch alle Orte: Hof, Lindhain, Stollen, Altwald, Spiegelsee, Kammgebirge, Dämmermoor, Ballonwiese, Inseln. */
async function tourPoints(page) {
  const places = await page.evaluate(() => window.t.places());
  const at = (id, fx = 0.5, fz = 0.5) => {
    const p = places.find((q) => q.id === id);
    return [Math.round(p.origin[0] + p.size[0] * fx), Math.round(p.origin[2] + p.size[2] * fz)];
  };
  return [
    [2, 4], at('lindhain'), at('lindhain', 0.2, 0.8), [2, 4], at('stollen'), at('altwald'), at('altwald', 0.8, 0.2),
    at('spiegelsee'), at('kammgebirge'), at('kammgebirge', 0.5, 0.9), at('daemmermoor'), at('daemmermoor', 0.2, 0.7),
    [20, -20], at('himmelsinseln', 0.15, 0.85), [...at('himmelsinseln', 0.5, 0.5), true], [...at('himmelsinseln', 0.8, 0.2), true],
    [...at('himmelsinseln', 0.3, 0.3), true], [10, -10], [2, 4],
  ];
}

const ROUNDS = [
  { mode: 'Desktop', slug: 'desktop', width: 1024, height: 720, touch: false, stones: true },
  { mode: 'Touch hochkant', slug: 'hoch', width: 390, height: 740, touch: true },
  { mode: 'Tablet quer, CPU vierfach gedrosselt', slug: 'tablet', width: 1024, height: 768, touch: true, throttle: 4, metricsOnly: true },
];

try {
  for (const round of ROUNDS) {
    const { mode, slug, width, height, touch } = round;
    const host = await open(width, height, touch, 'host', `${slug} A: `);
    const guest = await open(width, height, touch, 'guest', `${slug} B: `);
    const m = { mode, width, height };
    metrics.rounds.push(m);
    const activate = (page, loc) => touch ? loc.tap() : loc.click();
    const at = (page, key) => page.locator(`[data-key="${key}"]`);
    const shot = async (page, name) => page.screenshot({ path: path.join(run.dir, `${name}-${slug}.png`) });
    if (round.throttle) {
      for (const c of [host, guest]) {
        const cdp = await c.ctx.newCDPSession(c.page);
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: round.throttle });
      }
    }

    // 1 · Neue Geschichtswelt (Generator 2), Gast lädt denselben Stand
    const text = await host.page.evaluate(() => window.t.init());
    await guest.page.evaluate((t) => window.t.init(t), text);
    await relay(host, guest);
    check(`${mode} · Gast und Gastgeberin starten gleich`, await same(host, guest));

    // 2 · Rundgang durch alle Orte, Revisionen sys.map zählen
    const tour = await host.page.evaluate((pts) => window.t.tour(pts), await tourPoints(host.page));
    await relay(host, guest);
    m.tour = tour;
    check(`${mode} · Rundgang: besuchte Flächen als ein Datensatz, Gast gleich Gastgeberin`, await same(host, guest),
      `${tour.mapRevisions} Revisionen sys.map (${tour.mapBytes} Bytes), mapSeen ${tour.seenBytes} Bytes, ${tour.moves} Bewegungen, ${tour.skipped} übersprungen`);
    check(`${mode} · besuchte Flächen bleiben klein`, tour.seenBytes < 400 && tour.mapRevisions < 120);

    // 3 · Karte öffnen: Öffnen rechnet nichts, das Bild wird in Scheiben fertig
    const dialog = (page) => page.getByRole('dialog', { name: 'Tagebuch' });
    // a) unterwegs: der Maler hat beim Gehen schon gezeichnet, Öffnen zeigt das fertige Bild
    await host.page.evaluate(() => window.t.waitMap());
    const openFirst = await host.page.evaluate(() => window.t.open('chapter'));
    m.openFirstChapter = openFirst;
    const openWarm = await host.page.evaluate(() => window.t.open('map'));
    // wiederholt: das erste Öffnen einer Seite trägt einmalige Kosten (Stil, Übersetzung des Codes, Speicherbereinigung)
    const again = [];
    for (const p of ['chapter', 'map', 'village', 'map']) again.push([p, (await host.page.evaluate((x) => window.t.open(x), p)).sync]);
    m.openAgain = again;
    check(`${mode} · Karte geöffnet, Bild schon fertig (beim Gehen gezeichnet)`, await dialog(host.page).isVisible()
      && await host.page.locator('.glim-journal-frame canvas').isVisible() && await host.page.evaluate(() => window.t.painterStats().pending === 0),
      `Öffnen ${openWarm.sync.toFixed(1)} ms, ${openWarm.frame.toFixed(0)} ms bis zum nächsten Bild (erstes Öffnen überhaupt, Kapitelseite: ${openFirst.sync.toFixed(1)} ms; danach ${again.map(([p, t]) => `${p} ${t.toFixed(1)}`).join(', ')} ms)`);
    // b) kalt: Spielstand frisch geladen (leere Teilstücke), Tagebuch sofort auf der Karte geöffnet
    const reloadMs = await host.page.evaluate(() => window.t.reload());
    const openHost = await host.page.evaluate(() => window.t.open('map'));
    const drawHost = await host.page.evaluate(() => window.t.waitMap());
    m.openWarm = openWarm;
    m.reloadMs = reloadMs;
    m.open = openHost;
    m.draw = drawHost;
    check(`${mode} · Kartenbild nach dem Laden fertig`, drawHost.ready, `${drawHost.ms?.toFixed(0)} ms bis fertig, ${drawHost.tiles} Kacheln, ${drawHost.slices} Scheiben, längste Scheibe ${drawHost.worst.toFixed(1)} ms, längste Pause zwischen Bildern ${drawHost.worstGap.toFixed(0)} ms`);
    check(`${mode} · Öffnen des Tagebuchs ohne Ruckeln, auch während der Maler noch rechnet`, openHost.sync < (round.throttle ? 200 : 60) && openWarm.sync < (round.throttle ? 200 : 60),
      `${openHost.sync.toFixed(1)} ms bis offen, ${openHost.frame.toFixed(0)} ms bis zum nächsten Bild`);
    await guest.page.evaluate(() => window.t.open('map'));
    const drawGuest = await guest.page.evaluate(() => window.t.waitMap());
    const [hHost, hGuest] = [await host.page.evaluate(() => window.t.mapHash()), await guest.page.evaluate(() => window.t.mapHash())];
    check(`${mode} · fertiges Bild: Hinweis „wird noch gezeichnet“ verschwindet`, await host.page.locator('[data-view="map-pending"]').count() === 0);
    check(`${mode} · Tagebuch zeigt genau die gerechneten Pixel seines Ausschnitts`, await host.page.evaluate(() => window.t.shownMatches()) === true);
    check(`${mode} · Kartenbild auf beiden Geräten gleich`, drawGuest.ready && hHost === hGuest, hHost);
    await host.page.waitForTimeout(150);
    await shot(host.page, 'karte');
    if (round.metricsOnly) {
      await host.close();
      await guest.close();
      logs.push(...host.logs, ...guest.logs);
      continue;
    }

    // 4 · Markierung setzen (Gastgeberin, Tippen auf die Karte), beim zweiten Profil sehen
    const frame = host.page.locator('.glim-journal-frame');
    const box = await frame.boundingBox();
    const tapAt = { x: box.x + box.width * 0.3, y: box.y + box.height * 0.62 };
    if (touch) await host.page.touchscreen.tap(tapAt.x, tapAt.y); else await host.page.mouse.click(tapAt.x, tapAt.y);
    check(`${mode} · Tippen auf die Karte wählt eine Stelle`, await host.page.locator('.glim-journal-pin[data-kind="spot"]').count() === 1);
    const name = at(host.page, 'map-mark-name');
    await activate(host.page, name);
    await name.pressSequentially('Pilze am Bach wasd');
    check(`${mode} · Tippen im Namensfeld bleibt im Feld`, await name.inputValue() === 'Pilze am Bach wasd');
    await name.fill('Pilze am Bach');
    await activate(host.page, at(host.page, 'map-mark'));
    await relay(host, guest);
    const marks = await host.page.evaluate(() => Object.values(window.t.state().records.mapMark ?? {}));
    check(`${mode} · map.mark angenommen`, marks.length === 1 && marks[0].name === 'Pilze am Bach');
    const id = marks[0]?.id;
    await guest.page.evaluate(() => window.t.open('map'));
    const guestPin = guest.page.locator(`.glim-journal-pin[data-kind="mark"][data-id="${id}"]`);
    await guest.page.locator('.glim-journal-frame').scrollIntoViewIfNeeded();
    await shot(guest.page, 'markierung-gast');
    check(`${mode} · zweites Profil sieht die Markierung auf der Karte und in der Liste`, await guestPin.isVisible()
      && (await guest.page.locator('[data-view="marks"]').innerText()).includes('Pilze am Bach')
      && (await guest.page.locator('[data-view="marks"]').innerText()).includes('von der anderen'));
    await shot(host.page, 'markierung');

    // 5 · Umbenennen auf dem Gast, Gastgeberin sieht den neuen Namen
    await activate(guest.page, at(guest.page, `map-rename-${id}`));
    const rename = at(guest.page, 'map-rename-name');
    await rename.fill('Steinpilze');
    await activate(guest.page, at(guest.page, 'map-rename-save'));
    await relay(host, guest);
    await host.page.evaluate(() => window.t.open('map'));
    check(`${mode} · Umbenennen vom Gast kommt bei beiden an`, (await host.page.locator('[data-view="marks"]').innerText()).includes('Steinpilze')
      && await same(host, guest));
    await shot(guest.page, 'umbenannt');

    // 6 · Entfernen mit Rückfrage
    await activate(host.page, at(host.page, `map-remove-${id}`));
    check(`${mode} · Entfernen fragt nach`, await at(host.page, 'map-remove-yes').isVisible());
    await activate(host.page, at(host.page, 'map-remove-no'));
    check(`${mode} · „Behalten“ lässt sie stehen`, await host.page.locator(`.glim-journal-pin[data-id="${id}"]`).count() === 1);
    await activate(host.page, at(host.page, `map-remove-${id}`));
    await activate(host.page, at(host.page, 'map-remove-yes'));
    await relay(host, guest);
    await guest.page.evaluate(() => window.t.open('map'));
    check(`${mode} · entfernt bei beiden`, await guest.page.locator('.glim-journal-pin[data-kind="mark"]').count() === 0 && await same(host, guest));

    // 7 · Dorftagebuch: Ausblick „noch … Herzen bis …“, Freischaltung bei genau ihrer Stufe
    const setRep = (person, value) => host.page.evaluate(([p, v]) => window.t.act(1, 'test.set', { collection: 'villageReputation', id: p, value: { value: v } }), [person, value]);
    await setRep('selma', 3);
    await setRep('hedda', 2);
    await relay(host, guest);
    await guest.page.evaluate(() => window.t.open('village'));
    const next = guest.page.locator('[data-view="village-next"]');
    const nextText = await next.innerText();
    check(`${mode} · Ausblick nennt die nächsten Freischaltungen`, /Noch 1 Herz bei/.test(nextText) && nextText.includes('Bauplan Gemeinschaftstruhe') && nextText.includes('Höhenlinien'), nextText.replace(/\s+/g, ' ').slice(0, 160));
    const selma1 = guest.page.locator('[data-person="selma"] [data-id="selma.1"]');
    check(`${mode} · Selma 1 vor der Stufe gesperrt`, await selma1.getAttribute('data-unlocked') === 'false');
    await shot(guest.page, 'dorf');
    const before = await host.page.evaluate(() => window.t.mapHash());
    await setRep('selma', 4);
    await relay(host, guest);
    await guest.page.evaluate(() => window.t.open('village'));
    check(`${mode} · Selma 1 bei genau Ruf 4 freigeschaltet`, await selma1.getAttribute('data-unlocked') === 'true');
    await host.page.evaluate(() => window.t.open('map'));
    await host.page.evaluate(() => window.t.waitMap());
    check(`${mode} · Höhenlinien erscheinen auf der Karte`, await host.page.evaluate(() => window.t.mapHash()) !== before);
    await host.page.waitForTimeout(100);
    await shot(host.page, 'karte-hoehenlinien');

    // 8 · Inschriften: Reihenfolge der Vorgeschichte, ungelesene als Lücke, mit Mira die Titel
    for (const [loreId, slot] of [['inschrift.07', 1], ['inschrift.01', 2], ['inschrift.13', 1]]) {
      await host.page.evaluate(([l, s]) => window.t.act(s, 'test.set', { collection: 'lore', id: l, value: { by: window.t.ids()[s - 1], tick: window.t.state().clock.tick } }), [loreId, slot]);
    }
    await relay(host, guest);
    await guest.page.evaluate(() => window.t.open('lore'));
    const items = guest.page.locator('[data-view="lore"] li');
    const rows = await items.evaluateAll((li) => li.map((el) => [el.dataset.id, el.dataset.read]));
    check(`${mode} · Inschriften in der Reihenfolge der Geschichte, drei gelesen`, rows.length === 14 && rows[0][0] === 'inschrift.01'
      && rows.filter(([, r]) => r === 'true').map(([i]) => i).join() === 'inschrift.01,inschrift.07,inschrift.13');
    const gap = await guest.page.locator('[data-view="lore"] li[data-id="inschrift.02"]').innerText();
    check(`${mode} · ungelesene als Lücke ohne Titel`, gap.includes('Noch nicht gefunden') && !gap.includes('Vom Glimmer'));
    await shot(guest.page, 'inschriften');
    await setRep('mira', 4);
    await relay(host, guest);
    await guest.page.evaluate(() => window.t.open('lore'));
    check(`${mode} · mit Mira zeigt die Lücke den Titel`, (await guest.page.locator('[data-view="lore"] li[data-id="inschrift.02"]').innerText()).includes('Vom Glimmer'));
    check(`${mode} · Inschriften und Dorf passen in die Breite`, await guest.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth
      && [...document.querySelectorAll('.glim-journal-box')].every((b) => b.scrollWidth <= b.clientWidth + 1)));
    check(`${mode} · Stand nach allem gleich`, await same(host, guest));

    // 9 · Speichern und neu laden: Markierung und besuchte Flächen bleiben (Rollentausch: der Gast lädt den Text als Gastgeberin)
    await host.page.evaluate(() => window.t.act(1, 'map.mark', { pos: [2, 20, 4], name: 'Hoftor' }));
    await relay(host, guest);
    const saved = await guest.page.evaluate(() => window.t.save());
    const swapped = await open(width, height, touch, 'host', `${slug} B': `);
    await swapped.page.evaluate((t) => window.t.init(t), saved);
    const kept = await swapped.page.evaluate(() => { const r = window.t.state().records; return { marks: Object.values(r.mapMark ?? {}).map((x) => x.name), seen: r.mapSeen?.main?.ground }; });
    const hostSeen = await host.page.evaluate(() => window.t.state().records.mapSeen.main.ground);
    check(`${mode} · nach Speichern und Laden beim anderen Gerät: Markierung und Flächen da`, kept.marks.join() === 'Hoftor' && kept.seen === hostSeen);
    logs.push(...swapped.logs);
    await swapped.close();

    // 10 · Steinhälften im echten Renderer
    if (round.stones) {
      const y = await host.page.evaluate(() => window.t.standY(2, 6));
      m.stones = [];
      for (const [name, gap, story] of [['nah-geschichte', 1.4, true], ['nah', 1.4, false], ['mittel', 9, false], ['fern', 26, false]]) {
        const out = await host.page.evaluate((a) => window.t.stones(a), { pos: [2.5, y, 6.5], gap, story });
        m.stones.push({ name, gap, story, glow: out.glow });
        await host.page.screenshot({ path: path.join(run.dir, `stein-${name}-${slug}.png`) });
      }
      check(`${mode} · Steinhälften: Stärke fällt mit dem Abstand, Geschichte heller`,
        m.stones[0].glow > m.stones[1].glow && m.stones[1].glow > m.stones[2].glow && m.stones[2].glow > m.stones[3].glow && m.stones[3].glow === 0,
        m.stones.map((s) => `${s.name} ${s.glow.toFixed(2)}`).join(', '));
      await host.page.evaluate(() => window.t.hideStage());
    }

    logs.push(...host.logs, ...guest.logs);
    await host.close();
    await guest.close();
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
