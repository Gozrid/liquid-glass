// Store-Abnahme der Pixeloberfläche mit dem Hofexport aus 0.7, Desktop und simuliertem Tablet.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BASE, PLAN, answerFigure, assertServer, catalogEntry, desktop, inRegistry, mod, openProfile, runDir, shippedParts, storeInstall, tally } from '../lib.mjs';
import { WIN, connect, dbg, frames, head, ses, stateIs, until } from './1i-licht-mess.mjs';
import { face, go, invoke } from './2i-hof-hilfen.mjs';
const { VERSIONS } = await import(mod('glimmer/versions.js'));

await assertServer();
const run = runDir('3ui');
const checks = tally();
const profiles = [];
const portrait = process.argv.includes('--hochformat');
const metrics = { aufruf: 'node plan/glimmertal/tests/browser/3ui.mjs' + (portrait ? ' --hochformat' : ''), adresse: BASE, node: process.version,
  plattform: process.platform + ' ' + process.arch, profile: {}, messungen: [] };
const fixture = path.join(PLAN, 'tests/fixtures/saves/lindhain-0.7.glimmertal.world');
const expected = JSON.parse(fs.readFileSync(fixture.replace('.glimmertal.world', '.expect.json')));
const { tickAt } = await import(mod('glimmer/sim/clock.js'));
const find = (p, selector) => p.page.locator(WIN + ' ' + selector);
const activate = (p, selector) => p.touch ? find(p, selector).tap() : find(p, selector).click();
const shot = (p, name) => find(p, '.glim').screenshot({ path: path.join(run.dir, p.name + '-' + name + '.png') });
const check = (label, condition, detail = '') => { checks.check(label, condition, detail); assert.ok(condition, label); };

async function measure(p, selector) {
  const box = await find(p, selector).evaluate((b) => {
    const r = b.getBoundingClientRect();
    const css = getComputedStyle(b);
    return { breite: r.width, hoehe: r.height, text: b.getAttribute('aria-label') || b.textContent.trim(),
      erreichbar: b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
      rahmen: css.borderTopLeftRadius, schatten: css.boxShadow, schrift: css.fontSize, ueberlauf: b.scrollWidth > b.clientWidth + 1 };
  });
  metrics.messungen.push({ profil: p.name, selector, ...box });
  check(p.name + ' · ' + selector, box.erreichbar && !box.ueberlauf && box.rahmen === '0px' && box.breite >= 44 && box.hoehe >= 44);
}
async function focusCheck(p) {
  await p.page.keyboard.press('Tab');
  const focus = await p.page.evaluate(() => {
    const b = document.activeElement;
    const css = getComputedStyle(b);
    return { id: b.dataset.act || b.dataset.way, sichtbar: b.matches(':focus-visible'), rahmen: css.outlineStyle, breite: css.outlineWidth };
  });
  check(p.name + ' · Tab zeigt den Fokus im Spiel', !!focus.id && focus.sichtbar && focus.rahmen === 'solid' && parseFloat(focus.breite) >= 2, JSON.stringify(focus));
}
async function builder(p) {
  await activate(p, '[data-way="build"]');
  await activate(p, '.glim-panel [data-act="weidenhang"]');
  await find(p, '.glim-ed').waitFor();
  await p.page.waitForFunction(() => document.querySelector('.glim')._glimmer.session.editor?.debug.isReady());
  // 7A · 7B: Die Palette ist nach Blockgruppen in Seiten geteilt. Die Planke steht auf der ersten Seite der Gruppe Baustoff,
  // die Auswahl „Gruppe“ neben den Seitenknöpfen springt dorthin.
  await find(p, '.glim-ed-sel[data-field="group"]').selectOption('build');
  const tool = '.glim-hud-slot[data-block="block.plank"]';
  await measure(p, tool);
  await activate(p, tool);
  await ses(p, (s) => s.editor.debug.setPose({ pos: [-1.2, 21.88, -1], yaw: Math.atan2(.3, 2.5), pitch: Math.atan2(-4, Math.hypot(.3, 2.5)) }));
  await frames(p, 4);
  const target = await ses(p, (s) => s.editor.debug.target()?.adjacent);
  assert.deepEqual(target, [-2, 20, -4]);
  assert.equal(await ses(p, (s, pos) => s.editor.debug.block(...pos), target), 'block.air');
  if (p.touch) {
    await measure(p, '.glim-touch-btn[data-act="place"]');
    await activate(p, '.glim-touch-btn[data-act="place"]');
  } else await find(p, '.glim-play > canvas').click({ button: 'right' });
  check(p.name + ' · Planke aus der Palette an der Zielzelle gesetzt',
    await ses(p, (s, pos) => s.editor.debug.block(...pos), target) === 'block.plank', target.join(', '));
  await shot(p, 'baumeister');
  await activate(p, '.glim-ed [data-act="save"]');
  await find(p, '.glim-ed-state[data-state="saved"]').waitFor();
  await activate(p, '.glim-ed [data-act="back"]');
  assert.ok(await stateIs(p, 'menu'));
}
async function inventory(p) {
  if (p.touch) await activate(p, '.glim-touch-btn[data-act="inventory"]');
  else await p.page.keyboard.press('KeyE');
  const inv = '[data-view="inventory"][data-open="true"]';
  const hoe = inv + ' [data-act="item"][data-item="item.tool.hoe.wood"]';
  await find(p, hoe).scrollIntoViewIfNeeded();
  await measure(p, hoe);
  await activate(p, hoe);
  check(p.name + ' · Hacke im Inventar gewählt', await find(p, hoe).getAttribute('aria-pressed') === 'true');
  await shot(p, 'inventar');
  await activate(p, inv + ' [data-act="slot"][data-slot="8"]');
  await activate(p, inv + ' [data-act="done"]');
  const slot = '.glim-hud-slot[data-slot="8"][data-block="item.tool.hoe.wood"]';
  await find(p, slot).waitFor();
  if (p.touch) await activate(p, slot);
  else await p.page.keyboard.press('Digit9');
  await measure(p, slot);
  // Der Platz bleibt seit Korrekturen B2 stehen, sein Rahmen blendet über (.12 s): Ruhe abwarten, dann messen
  const selection = await find(p, slot).evaluate(async (b) => {
    const sofort = getComputedStyle(b).boxShadow;
    await Promise.all(b.getAnimations().filter((a) => a instanceof CSSTransition).map((a) => a.finished.catch(() => {})));
    return { selected: b.getAttribute('aria-pressed'), shadow: getComputedStyle(b).boxShadow, sofort };
  });
  metrics.messungen.push({ profil: p.name, selector: slot, auswahl: selection });
  check(p.name + ' · Hacke aktiv, ausgewählter Platz mit Glimmerrahmen', selection.selected === 'true' && selection.shadow.includes('rgb(255, 218, 134)'));
  await shot(p, 'partie');
}
async function visit(p) {
  // Der Export startet vor der Werkbank. Dem Kiesweg bis zu Heddas Haustür folgen.
  await go(p, [0.5, -43.5], [0.5, -32.5], [-16.5, -32.5, .2], [-16.5, -29.7, .2]);
  const pos = await dbg(p, (d) => d.people().find((person) => person.id === 'hedda').pos);
  await face(p, [pos[0], pos[1] + 1.05, pos[2]]);
  assert.ok(await until(p, (d) => d.use()?.personId === 'hedda'));
  if (p.touch) await activate(p, '.glim-touch-btn[data-act="use"]');
  else await p.page.keyboard.press('KeyQ');
  const view = '[data-view="village"]:not([hidden])';
  const talk = view + ' [data-key="village.talk:"]';
  await measure(p, talk);
  const previous = await dbg(p, (d) => d.records().villageTalk?.[d.actorId]?.tick ?? -1);
  await activate(p, talk);
  assert.ok(await until(p, (d, tick) => {
    const message = d.records().villageTalk?.[d.actorId];
    return message?.personId === 'hedda' && message.text && message.tick > tick;
  }, previous));
  check(p.name + ' · Heddas Gespräch mit ihrem Porträt geöffnet', await find(p, view + ' .glim-village-face svg').isVisible());
  await shot(p, 'dorfgespraech');
  await activate(p, view + ' [data-act="close"]');
}

try {
  assert.deepEqual((await catalogEntry()).parts.slice().sort(), shippedParts());
  for (const [name, touch, width, height] of [['desktop', false, 1440, 900], ['tablet', true, portrait ? 820 : 1180, portrait ? 1180 : 820]]) {
    const p = await openProfile('3ui-' + name, { fresh: true, width, height, hasTouch: touch });
    Object.assign(p, { name, touch });
    profiles.push(p);
    p.page.setDefaultTimeout(10000);
    await desktop(p.page);
    assert.ok(await storeInstall(p.page));
    const version = await inRegistry(p.page, (r) => r.info('glimmer').v);
    metrics.profile[name] = { width, height, hasTouch: touch, version, chromium: p.ctx.browser().version() };
    check(name + ` · Store-Paket ${VERSIONS.app} installiert`, version === VERSIONS.app);
    assert.equal(await p.page.evaluate(() => matchMedia('(pointer:coarse)').matches), touch);
    await p.page.mouse.move(0, 0);
    await p.page.locator('#notes .note').first().waitFor({ state: 'hidden', timeout: 15000 });
    await builder(p);
    if (!touch) {
      await find(p, '[data-field="world-file"]').setInputFiles(fixture);
      await find(p, '.glim-world [data-act="open-world"]').waitFor();
    } else await find(p, '.glim-worlds[data-count="0"]').waitFor();
    await measure(p, '[data-way="build"]');
    await focusCheck(p);
    await shot(p, 'start');
  }
  const [A, B] = profiles;
  await activate(A, '.glim-world [data-act="open-world"]');
  await answerFigure(A.page);
  await activate(B, '[data-way="join"]');
  metrics.verbindung = await connect(A, B);
  check('Beide Profile spielen im gespeicherten Hof', metrics.verbindung.ok && (await head(A)).worldId === expected.worldId && (await head(B)).worldId === expected.worldId);
  for (const p of profiles) {
    const saved = await dbg(p, (d, chests) => ({
      quest: d.records().villageQuest.hedda.stage,
      chests: chests.map(({ pos }) => ({ block: d.block(...pos), items: d.records().chest?.[pos.join(',')]?.items || {} })),
    }), expected.chests);
    assert.deepEqual(saved.chests, expected.chests.map(({ items }) => ({ block: 'block.chest', items })));
    check(p.name + ' · alter Auftrag und beide Truhen nach dem Beitritt erhalten', saved.quest === 'completed');
    await inventory(p);
  }
  await invoke(A, [12, 20, -45], 'craft');
  const recipe = '[data-view="craft"][data-open="true"] [data-recipe="recipe.chest"][data-act="recipe"]';
  await find(A, recipe).scrollIntoViewIfNeeded();
  await activate(A, recipe);
  check('Werkbank zeigt den freigespielten Truhenbauplan', await find(A, recipe).getAttribute('data-locked') === 'false');
  await shot(A, 'werkbank');
  await activate(A, '[data-view="craft"] [data-act="done"]');
  await activate(B, '.glim-touch-btn[data-act="menu"]');
  await activate(B, '.glim-panel [data-act="avatar"]');
  const option = '[data-view="avatar"] [data-field="topColor"] button[data-value="3"]';
  await find(B, option).scrollIntoViewIfNeeded();
  await activate(B, option);
  check('Tablet · Kleidung in der Figurenansicht gewählt', await find(B, option).getAttribute('aria-checked') === 'true');
  const preview = await find(B, '.glim-av-stage').evaluate((stage) => {
    const bounds = stage.getBoundingClientRect();
    const view = stage.closest('.glim-av').getBoundingClientRect();
    return bounds.height > 100 && bounds.top >= view.top && bounds.bottom <= view.bottom;
  });
  check('Tablet · Figur beim Wechsel der Kleidungsfarbe im Bild', preview);
  await shot(B, 'figur');
  await activate(B, '[data-view="avatar"] [data-act="cancel"]');
  // Ein neuer Abend erlaubt beiden Figuren ein frisches Gespräch, unabhängig vom exportierten Spieltag.
  const day = await dbg(A, (d) => d.day());
  await dbg(A, (d, tick) => d.setClock(tick), tickAt(day + 1, 19, 30));
  for (const p of profiles) {
    if (await find(p, '[data-view="summary"]:not([hidden])').count()) await activate(p, '[data-view="summary"] button');
    await visit(p);
  }
} catch (error) {
  checks.note(error.stack);
  checks.check('Durchlauf vollständig', false);
  for (const p of profiles) await shot(p, 'fehler').catch(() => {});
} finally {
  for (const p of profiles) await p.close();
  process.exitCode = checks.done(profiles.flatMap((p) => p.logs)) ? 1 : 0;
  fs.writeFileSync(path.join(run.dir, 'messwerte.json'), JSON.stringify(metrics, null, 2) + '\n');
  fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), checks.lines.join('\n') + '\n');
  console.log(run.dir);
}
