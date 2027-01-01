// szene-hilfen.mjs — Hilfen des Szenentors (browser/szene.mjs) und des Systemtors: Profile mit Szenen, Prüfwelt, Durchspielen, Bilder.
// Vertrag: technik.md 17.10.
import fs from 'node:fs';
import path from 'node:path';
import { desktop, mod, openContext, sleep, storeInstall } from '../lib.mjs';
import { WIN, connect, dbg, ses, stateIs, until, way } from './1i-licht-mess.mjs';
import { command, journal, node, openJournal } from './6i-hilfen.mjs';
import { openSaved, panel } from './2i-hof-hilfen.mjs';

export const FORMATE = Object.freeze({
  computer: { width: 1280, height: 800 }, hoch: { width: 390, height: 844 }, quer: { width: 844, height: 390 }, tablet: { width: 1180, height: 820 },
});
const { STORY_CHAPTERS } = await import(mod('glimmer/content/catalog.js'));
const { encodeWorld } = await import(mod('glimmer/save/codec.js'));
export { dbg, ses, until, stateIs, node, command, journal, openJournal, STORY_CHAPTERS, encodeWorld };

export const film = (p) => dbg(p, (d) => d.film());
export const both = (pair, fn) => Promise.all(pair.map(fn));
export async function setFormat(p, name) {
  p.format = name;
  await p.page.setViewportSize(FORMATE[name]);
  if (name === 'quer') await sideways(p);
}
/** „Bitte hochkant“ (B15) liegt quer über Spiel und Szene: trotzdem weiter. Das gilt, bis Glimmertal neu geöffnet wird. */
export async function sideways(p) {
  const go = p.page.locator(`${WIN} .glim-turn [data-act="sideways"]`);
  if (await go.waitFor({ timeout: 600 }).then(() => true, () => false)) await go.click();
}

/** Ein Profil mit eingeschalteten Szenen. extra: Szenen, die nicht ausgeliefert werden (Probeszene). */
export async function profile(browser, tag, format, extra = []) {
  const p = await openContext(browser, { ...FORMATE.computer, hasTouch: format !== 'computer', tag: `${tag}: `, scenes: true,
    init: { content: `window.glimmerProbe = { scenes: ${JSON.stringify(extra)} };` } });
  p.tag = tag;
  p.format = format;
  p.page.setDefaultTimeout(12000);
  await desktop(p.page);
  await storeInstall(p.page);
  if (!await stateIs(p, 'menu')) throw new Error(`${tag}: Startmenü fehlt`);
  await p.page.locator(`${WIN} button.wc.max`).click();                 // Fenster füllt den Schreibtisch und folgt jeder Bildgröße
  await sleep(400);
  await setFormat(p, format);                    // der Store selbst wird in Computergröße bedient
  return p;
}
/** Beide im Startmenü: Die Gastgeberin lädt die Prüfwelt und öffnet sie, die andere tritt bei. */
export async function play(host, guest, world, router = null) {
  await node(host, '[data-field="world-file"]').setInputFiles({ name: 'szene.world', mimeType: 'application/json', buffer: Buffer.from(encodeWorld(world)) });
  await host.page.locator(`${WIN} .glim-world[data-world="${world.worldId}"]`).waitFor();
  return enter(host, guest, world.worldId, router);
}
export async function enter(host, guest, worldId, router = null) {
  await openSaved(host, worldId);
  await guest.page.locator(way('join')).click();
  const result = await connect(host, guest, router);
  if (!result.ok) throw new Error('Die Profile spielen nicht gemeinsam');
  return result;
}
export async function leave(p) {
  if (await stateIs(p, 'menu', 100)) return;
  const menu = p.page.locator(panel('menu'));
  for (let i = 0; i < 4 && !await menu.isVisible(); i++) {
    if (await stateIs(p, 'playing', 300)) await p.page.keyboard.press('Escape');
    await menu.waitFor({ timeout: 1000 }).catch(() => {});
  }
  await menu.click();
  if (!await stateIs(p, 'menu')) throw new Error('Startmenü fehlt');
  await ses(p, (s) => s.settled?.());
}

// ---------- Bedienen ----------
const press = (p, sel) => p.page.locator(`${WIN} .glim-scene ${sel}`).click({ timeout: 6000 });
export const next = (p) => press(p, '[data-act="next"]');
export const skip = (p) => press(p, '[data-act="skip"]');
export const choose = (p, id) => press(p, `[data-answer="${id}"]`);
/** Stimmt an diesem Abschnitt zu, wie eine Spielerin tippt: erst der ganze Text, dann weiter. key: Taste statt Knopf. */
export async function agree(p, beat, key = null) {
  for (let i = 0; i < 20; i++) {
    const l = (await film(p))?.live;
    if (!l || l.beat !== beat || l.mine) return;
    if (l.phase === 'spielt' && l.t > 0.2) { if (key) await p.page.keyboard.press(key); else await next(p).catch(() => {}); }
    await sleep(120);
  }
  throw new Error(`${p.tag}: Zustimmung zu Abschnitt ${beat} kommt nicht an`);
}
export const status = (p) => p.page.locator(`${WIN} .glim-scene-row p`).textContent();
export const hudShown = (p) => p.page.evaluate((w) => { const el = document.querySelector(`${w} .glim-hud`); return !!el && getComputedStyle(el).visibility === 'visible'; }, WIN);
/** Wartet, bis dieses Gerät die Szene spielt (Umgebung geladen, Blende auf). */
export const plays = (p, id, timeout = 40000) => until(p, (d, id) => { const l = d.film().live; return l && l.id === id && l.phase === 'spielt' ? l : null; }, id, timeout);
export const over = (p, timeout = 30000) => until(p, (d) => !d.film().live && !d.film().main, null, timeout);

/** Der Abspann öffnet sich nach finale/gabe von selbst: überspringen, damit die Prüfung weitergehen kann. → true, wenn er offen war */
export async function endCredits(p) {
  const open = '[data-view="credits"][data-open="true"]';
  if (!await p.page.locator(`${WIN} ${open}`).isVisible()) return false;
  await p.page.locator(`${WIN} ${open} [data-act="skip"]`).click();
  await p.page.locator(`${WIN} ${open}`).waitFor({ state: 'hidden' });
  return true;
}

/** Fotografiert jeden Abschnitt dieses Geräts einmal, sobald seine Bewegung weit genug ist. */
export function camera(dir, taken = []) {
  fs.mkdirSync(dir, { recursive: true });
  return {
    taken,
    async shot(p, beat, extra = '') {
      const name = `${String(beat).padStart(2, '0')}${extra}`;
      if (taken.some((s) => s.name === name && s.format === p.format)) return;
      const file = path.join(dir, `${name}-${p.format}.jpg`);
      taken.push({ name, format: p.format, file });
      await p.page.locator(`${WIN} .glim-play`).screenshot({ path: file, type: 'jpeg', quality: 72, timeout: 8000 }).catch((err) => { taken.pop(); throw err; });
    },
  };
}

/**
 * Spielt die laufende Szene auf den genannten Geräten bis zum Ende: fotografiert, tippt sich durch Texte, beantwortet Entscheidungen (erst
 * gemeinsam falsch, dann richtig). together: gemeinsame Szene, sonst Wiedersehen je Gerät für sich.
 * first(abschnitt): eigener Schritt der Prüfung vor den Antworten, etwa verschiedene Antworten.
 * → { beats: { [tag]: [Abschnitt…] }, waited, answered, warnings, hidden: verdeckte Gesichter }
 */
export async function through(pair, scene, { cam = null, together = true, check = () => {}, formats = [], first = null, timeout = 180000 } = {}) {
  const walked = Object.fromEntries(pair.map((p) => [p.tag, []])), out = { beats: walked, waited: false, answered: false, warnings: [], hidden: [] }, end = Date.now() + timeout;
  const face = async (p, beat) => { const text = await covered(p); if (text) out.hidden.push(`Abschnitt ${beat}, ${p.format}: ${text}`);
    const told = scene.beats[beat].text && !scene.beats[beat].say && await p.page.evaluate((w) => [...document.querySelectorAll(`${w} .glim-scene-face`)].some((e) => e.getBoundingClientRect().width > 0), WIN);
    if (told) out.hidden.push(`Abschnitt ${beat}, ${p.format}: Erzählung zeigt ein Porträt`); };
  const answer = async (beat) => {
    const c = scene.beats[beat].choice, step = STORY_CHAPTERS[c.chapter].steps.find((s) => s.id === c.step), right = step.encounter.answer;
    const wrong = Object.keys(c.options).find((id) => id !== right);
    for (const f of formats) { const p = pair[0], was = p.format; await setFormat(p, f); await sleep(250); await cam?.shot(p, beat, 'x'); await face(p, beat); await setFormat(p, was); }
    await first?.(beat);
    if (wrong) {
      await both(pair, (p) => choose(p, wrong));
      // erst gelten lassen, wenn wirklich beide falsch geantwortet haben: Vorher steht dort noch „nicht einig“
      const note = await until(pair[1], (d, [ch, wrong]) => (d.records().story[ch]?.encounter?.wrong?.choice === wrong ? [...document.querySelectorAll('.glim-scene-choice p')].map((x) => x.textContent).find((x) => x && !/nicht einig/.test(x)) || null : null), [c.chapter, wrong], 6000);
      check('Entscheidung: gemeinsame falsche Antwort nennt einen Grund und hält die Szene an', !!note && (await film(pair[0])).live?.beat === beat, note ?? '');
    }
    await both(pair, (p) => choose(p, right));
    const done = await until(pair[1], (d, [c, s]) => !!d.records().story[c]?.encounter?.calm && !d.records().story[c].done.includes(s), [c.chapter, c.step], 8000);
    check('Entscheidung: gemeinsame richtige Antwort steht, die Handlung am Wächter ist noch offen', !!done, `${c.chapter}/${c.step}`);
    out.answered = true;
  };
  const visit = async (p) => {
    for (;;) {
      if (Date.now() > end) throw new Error(`${p.tag}: Szene steht: ${JSON.stringify(await film(p))}`);
      const { live } = await film(p) ?? {};
      if (!live || live.id !== scene.id) return;
      if (live.phase !== 'spielt') { await sleep(60); continue; }
      const b = live.beat, info = live.beats[b], list = walked[p.tag];
      if (list.at(-1) !== b) { list.push(b); for (const w of live.warnings) if (!out.warnings.includes(w)) out.warnings.push(w); }
      if (!info.stop) {
        if (live.t >= info.dur * 0.6) await cam?.shot(p, b);
        await sleep(50);
        continue;
      }
      if (live.mine) { await sleep(60); continue; }
      if (live.t < Math.min(scene.beats[b].text ? 1.2 : 0.4, info.dur)) { await sleep(60); continue; }
      if (scene.beats[b].text && !live.full) {
        await p.page.locator(`${WIN} .glim-scene`).click({ position: { x: 40, y: 60 } });        // Tippen irgendwo zeigt den ganzen Text
        if (!await until(p, (d, b) => { const l = d.film().live; return !l || l.beat !== b || l.full || l.t >= l.dur; }, b, 4000)) throw new Error(`${p.tag}: Tippen zeigt den Text nicht`);
        await sleep(120);
      }
      await until(p, (d, b) => { const l = d.film().live; return !l || l.beat !== b || l.t >= Math.min(l.dur, 3); }, b, 6000);
      await cam?.shot(p, b);
      await face(p, b);
      if (info.choice) {
        // Nur das erste Gerät antwortet für beide, das zweite wartet hier auf den nächsten Abschnitt
        if (p === pair[0]) { await until(pair[1], (d, b) => d.film().live?.beat === b && !!document.querySelector('.glim-scene-choice:not([hidden])'), b, 15000); await sleep(400); await answer(b); }
        await until(p, (d, b) => { const l = d.film().live; return !l || l.beat !== b; }, b, 60000);
        continue;
      }
      if (together && pair.length === 2 && !out.waited && p === pair[0]) {
        const partner = pair[1];
        await until(partner, (d, b) => d.film().live?.beat === b, b, 15000);
        await next(p);
        partner.hold = false;
        const text = await until(p, () => { const x = document.querySelector('.glim-scene-row p')?.textContent; return /^Wartet auf/.test(x) ? x : null; }, null, 3000);
        const stays = (await film(p)).live?.beat === b;
        check('Weiter: eine Zustimmung reicht nicht, Anzeige nennt die andere', !!text && stays, text ?? '');
        out.waited = true;
        continue;
      }
      if (together && pair.length === 2 && !out.waited && p === pair[1]) { await sleep(80); continue; }      // erst die Anzeige beim ersten Gerät prüfen
      await next(p).catch(async (err) => { const l = (await film(p))?.live; if (l && l.beat === b && !l.mine) throw err; });
      await until(p, (d, b) => { const l = d.film().live; return !l || l.beat !== b || l.mine; }, b, 4000);
    }
  };
  await both(pair, visit);
  return out;
}

/** Ist das Gesicht der sprechenden Figur frei von Textfeld, Antworten und Knöpfen? → null (frei oder niemand spricht im Bild) oder ein Satz */
export async function covered(p) {
  const head = (await film(p))?.live?.head;
  if (!head || head.x < 0 || head.x > 1 || head.chin < 0 || head.top > 1) return null;
  return p.page.evaluate(([w, h]) => {
    const view = document.querySelector(`${w} .glim-play`).getBoundingClientRect(), x = view.left + h.x * view.width, top = view.top + h.top * view.height, chin = view.top + h.chin * view.height;
    for (const el of document.querySelectorAll(`${w} .glim-scene-box, ${w} .glim-scene-choice > *, ${w} .glim-scene-row > *`)) {
      const r = el.getBoundingClientRect();
      if (r.width && r.height && getComputedStyle(el).visibility === 'visible' && el.textContent.trim() && r.left < x && r.right > x && r.top < chin && r.bottom > top) return `${el.className || el.tagName} verdeckt das Gesicht um ${Math.round(Math.min(chin, r.bottom) - Math.max(top, r.top))} von ${Math.round(chin - top)} Punkten`;
    }
    return null;
  }, [WIN, head]);
}

// ---------- Bilderbogen ----------
/** Ein Bild je Bildformat mit allen Abschnitten nebeneinander: So lässt sich eine Szene auf einen Blick beurteilen. */
export async function sheets(browser, shots, dir, title) {
  const out = [];
  for (const format of Object.keys(FORMATE)) {
    const list = shots.filter((s) => s.format === format).sort((a, b) => (a.name < b.name ? -1 : 1));
    if (!list.length) continue;
    const width = { computer: 420, tablet: 380, quer: 420, hoch: 190 }[format], cols = { computer: 4, tablet: 4, quer: 4, hoch: 8 }[format];
    const ctx = await browser.newContext({ viewport: { width: Math.min(cols, list.length) * (width + 8) + 8, height: 600 }, deviceScaleFactor: 1 }), page = await ctx.newPage();
    await page.setContent(`<style>body{margin:4px;background:#222;color:#eee;font:13px system-ui}main{display:flex;flex-wrap:wrap;gap:8px}figure{margin:0;width:${width}px}img{width:100%;display:block}</style>
      <p style="margin:2px 0 6px">${title} · ${format}</p><main>${list.map((s) => `<figure><img src="data:image/jpeg;base64,${fs.readFileSync(s.file).toString('base64')}">${s.name}</figure>`).join('')}</main>`);
    const file = path.join(dir, `bogen-${format}.jpg`);
    await page.screenshot({ path: file, fullPage: true, type: 'jpeg', quality: 72 });
    await ctx.close();
    out.push(file);
  }
  return out;
}
