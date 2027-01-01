// echt.mjs — echte Bedienung für die Tore echt-*.mjs (Korrektur P1). Beschreibung: tests/README.md, „Echte Bedienung“.
//
// Gehandelt wird nur wie am Gerät: Maus, Tasten und Klicks am Computer, Finger (CDP Input.dispatchTouchEvent) am Tablet. Der Prüfhaken der Partie
// dient allein zum Lesen, read() lässt nichts anderes zu. unit/echt.test.mjs durchsucht alle echt*.mjs nach verbotenen Abkürzungen.
//
//   player(browser, { name, touch?, width?, height? })   Gerät einer Spielerin { page, name, touch, … }. Touch hat weder Maus noch Tasten.
//   fromStore(p) · together(host, guest, welt)           App Store → Laden → Öffnen · Welt anlegen, Codes über „Kopieren“ und „Einfügen“, bis beide im Bild stehen
//   read(p, d => …, arg) · seen(p, d => …, arg, ms)      Zustand lesen · warten, bis er wahr ist (sonst null)
//   tries(schritt, fn) · tries()                         Schritt mit höchstens TRIES Versuchen, fn wirft beim Fehlschlag, danach ist das Tor rot · alle gezählten Schritte
//   turnMouse(p, punkt) · turnTouch(p, punkt)            Blick auf einen Weltpunkt, turn(p, punkt) wählt nach dem Gerät
//   walkKeys(p, zelle) · walkStick(p, zelle, { sweep })  Weg zu einer Zelle, walk(p, zelle) wählt nach dem Gerät. sweep: schaut sich beim Laufen um
//   press(p, akt) · hold(p, akt)                         Auslöser am Gerät: Touch-Fläche, Taste oder Maustaste · halten bis zum Aufruf des Ergebnisses
//   choose(p, blockId) · aim(p, zelle, punkt?)           Platz der Leiste wählen · Zelle ins Fadenkreuz nehmen
//   setBlock(p, boden, blockId) · breakBlock(p, zelle)   Block auf eine Zelle setzen · Zelle abbauen, wartet auf die Bestätigung
//   hit(p, auswahl) · view(p, name) · free(p)            Knopf klicken oder antippen · Ist die Tafel offen? · schließt, was offen ist, über den Knopf der Tafel, jede Tafel ein Schritt
//   steer(p) → lenken(richtung), jump()                  läuft, ohne sich umzudrehen: Tasten W A S D oder Knüppel. richtung in rad neben dem Blick, null hält an
//   circle(p) → stop()                                   läuft im Kreis, bis stop() (nur Computer)
//   faces(p)                                             Touch-Flächen und Leiste: Anzahl und was nicht frei im Bild liegt
//   use(p, art, fertig) · goal(beide, kapitel, schritt)  „Benutzen“, sobald die Taste das Richtige täte · zu zweit am Leuchtpunkt zustimmen
//   sleepTillMorning(beide)                              beide ins Bett auf dem Hof, sobald es sie nimmt (ab 12 Uhr), danach die Morgenkarte schließen
//   scenes(beide, ms) · visit(p, person) · button(p, knopf, fertig)   Szene überspringen · jemanden ansprechen · Knopf im Dorffenster
//   trade(p, 'buy' | 'sell', ware, anzahl)               im offenen Laden handeln, ohne Anzahl alles
//   finish(t, run, werte, logs, aufruf)                  Messwerte und Protokoll schreiben, Zahl der Fehler

import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, desktop, openContext, short, sleep } from '../lib.mjs';
import { WIN, loaded, stateIs, way } from './1i-licht-mess.mjs';
import { route } from './6i-hilfen.mjs';

export { WIN, sleep, stateIs };
export const TRIES = 3;
const MOUSE = 0.0025, TOUCH = 0.0065;            // rad je Pixel wie in ui/input.js
const FLICK = 250;                               // Pixel je Mausereignis, das Spiel zählt höchstens 300
const STICK = 58;                                // Radius des Knüppels
const EYE = 1.62, SPEED = 4.3;
const J = JSON.stringify;

// ---------- Lesen ----------
/** Was read() vom Prüfhaken herausgibt: nur Auskünfte, nichts davon handelt. */
export const READABLE = Object.freeze(['me', 'other', 'target', 'use', 'sight', 'bar', 'items', 'held', 'records', 'people', 'step', 'goals', 'chapter', 'block', 'light',
  'ghostTarget', 'mode', 'suggest', 'pending', 'lastResult', 'rev', 'tick', 'time', 'day', 'date', 'energy', 'coins', 'fight', 'film', 'frames', 'running', 'stats',
  'role', 'actorId', 'otherId']);
/** fn(d, arg) in der Seite, d = Auskünfte der laufenden Partie. null, wenn keine läuft. */
export const read = (p, fn, arg = null) => p.page.evaluate(([src, a, names]) => {
  const debug = document.querySelector('.win[data-app="glimmer"] .glim')?._glimmer?.session?.play?.debug;
  if (!debug) return null;
  const d = new Proxy({}, { get(_, key) {
    if (!names.includes(key)) throw new Error(`Echte Bedienung liest nur: „${String(key)}“ ist nicht erlaubt`);
    const v = debug[key];
    return typeof v !== 'function' ? v : key === 'suggest' ? () => v() : (...args) => v(...args);      // suggest(true) würde schalten
  } });
  return new Function('d', 'arg', `return (${src})(d, arg)`)(d, a);
}, [fn.toString(), arg, READABLE]);
/** Wartet, bis fn etwas Wahres liefert. → der Wert oder null nach ms */
export async function seen(p, fn, arg = null, ms = 15000) {
  const end = Date.now() + ms;
  for (;;) {
    const v = await read(p, fn, arg);
    if (v) return v;
    if (Date.now() > end) return null;
    await sleep(40);
  }
}
const frame = (p) => p.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ---------- Versuche ----------
const counted = [], notes = [];
/**
 * Führt einen Schritt aus. fn wirft, wenn er misslingt. Nach TRIES Versuchen ist er rot. Ohne Angabe: alle Schritte bisher.
 * Rot ist endgültig: Ein Schritt, in dem ein anderer rot wurde, versucht es nicht noch einmal, und finish() zählt jeden roten als Fehler.
 */
export async function tries(step, fn) {
  if (!step) return counted.map((c) => ({ ...c }));
  const entry = { schritt: step, versuche: 0 };
  counted.push(entry);
  for (;;) {
    entry.versuche += 1;
    try { return await fn(entry.versuche); } catch (err) {
      const why = String(err?.message || err).split('\n')[0];
      (entry.gruende ??= []).push(why);
      if (err?.rot) { entry.rot = true; throw err; }
      if (entry.versuche >= TRIES) { entry.rot = true; throw Object.assign(new Error(`${step}: auch der ${TRIES}. Versuch misslingt (${entry.gruende.join(' | ')})`), { rot: true }); }
    }
  }
}

// ---------- Gerät ----------
export async function player(browser, { name, touch = false, width = touch ? 1180 : 1440, height = touch ? 820 : 900 }) {
  const c = await openContext(browser, { width, height, hasTouch: touch, tag: `${name}: `, hints: true });        // hints: mit Hinweisen und Figuren-Editor (B4, B10)
  c.page.setDefaultTimeout(20000);
  return asPlayer(c, { name, touch });
}
/** Macht aus einem Kontext von openContext ein Gerät für die Funktionen hier. */
export const asPlayer = async (c, { name, touch = false }) => ({ ...c, name, touch, cdp: touch ? await c.ctx.newCDPSession(c.page) : null, fingers: new Map(), at: [0, 0] });
const node = (p, target) => (typeof target === 'string' ? p.page.locator(target) : target).first();
/** Klick oder Tipp auf ein sichtbares, freies Element. */
export async function hit(p, target) {
  const el = node(p, target);
  if (!p.touch) { await el.click(); return; }
  if (p.fingers.size) throw new Error(`${p.name}: Tipp auf ein Element, während noch ein Finger aufliegt`);
  await el.tap();
}
const shown = (p, selector, ms = 8000) => p.page.locator(selector).first().waitFor({ state: 'visible', timeout: ms });

/** Der Weg einer Spielerin: App Store → Spiele → Glimmertal → „Laden“ → „Öffnen“. */
export async function fromStore(p) {
  const store = '.win[data-app="store"]', get = `${store} .store-card[data-id="glimmer"] .store-get`;
  await desktop(p.page);
  await hit(p, '#dock .dock-item[data-app="store"]');
  await hit(p, `${store} nav button:has(span:text-is("Spiele"))`);
  await hit(p, get);
  await p.page.waitForFunction((sel) => document.querySelector(sel)?.textContent.trim() === 'Öffnen', get, { timeout: 60000 });
  await hit(p, get);
  if (!await stateIs(p, 'menu')) throw new Error(`${p.name}: Startmenü fehlt`);
}
const field = (f) => `${WIN} .glim-lobby textarea[data-field="${f}"]`;
const inLobby = (act) => `${WIN} .glim-lobby button[data-act="${act}"]`;
async function copied(p, kind) {
  await p.page.waitForFunction((sel) => /=\s*$/.test(document.querySelector(sel)?.value || ''), field(kind), { timeout: 30000 });
  await p.page.evaluate(() => navigator.clipboard.writeText(''));
  await hit(p, inLobby('copy'));
  const end = Date.now() + 5000;
  for (;;) {
    const text = await p.page.evaluate(() => navigator.clipboard.readText());
    if (text) return text;
    if (Date.now() > end) throw new Error(`${p.name}: „Kopieren“ legt nichts in die Zwischenablage`);
    await sleep(50);
  }
}
async function pasted(p, code) {
  await p.page.evaluate((c) => navigator.clipboard.writeText(c), code);      // der Weg durch den Messenger
  await hit(p, inLobby('paste'));
}
/** Daran ist im ausgelieferten play.js zu sehen, ob das Spiel beim ersten Betreten einer neuen Welt nach der eigenen Figur fragt (B10). */
export const ASKS_FIGURE = /\bopenAvatar\(\{ first: true \}\)/;
async function asksFigure() {
  const res = await fetch(`${BASE}/assets/js/os/store/apps/glimmer/play.js`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`play.js: ${res.status}`);
  return ASKS_FIGURE.test(await res.text());
}
/** Legt eine Welt an (oder öffnet welt.worldId aus der Liste) und verbindet beide. Danach stehen beide frei im Bild. */
export async function together(host, guest, world = 'Zu zweit') {
  if (typeof world === 'string') {
    await hit(host, way('open'));
    await host.page.locator(`${WIN} [data-field="world-name"]`).click();
    await host.page.keyboard.type(world);
    await hit(host, `${WIN} [data-act="create"]`);
  } else await hit(host, `${WIN} .glim-world[data-world="${world.worldId}"] [data-act="open-world"]`);
  // Eine Welt aus einer Datei fragt beim ersten Öffnen, wer man ist (S6). Kennt das Gerät sie schon, geht es gleich in die Lobby
  const asked = `${WIN} .glim-panel [data-act="figure-${world.figure ?? 1}"]`;
  await shown(host, `${WIN} .glim-lobby, ${asked}`, 20000);
  if (await host.page.locator(asked).first().isVisible()) await hit(host, asked);
  await hit(guest, way('join'));
  await pasted(guest, await copied(host, 'invite'));
  await pasted(host, await copied(guest, 'answer'));
  if (!(await Promise.all([host, guest].map((p) => stateIs(p, 'playing', 45000)))).every(Boolean)) throw new Error('Die beiden kommen nicht zusammen');
  const asks = await asksFigure(), fresh = typeof world === 'string';
  if (!asks) notes.push('Dieser Stand fragt beim ersten Betreten nicht nach der Figur (vor B10)');
  await Promise.all([host, guest].map(async (p) => {
    if (!await loaded(p)) throw new Error(`${p.name}: Die Welt baut sich nicht auf`);
    // Seit B10 fragt das Spiel kurz nach dem Beginn nach der Figur: in einer neuen Welt immer, in einer alten nur, wer noch keine hat
    if (asks) {
      const came = await view(p, 'avatar', fresh ? 20000 : 8000);
      if (!came && fresh) throw new Error(`${p.name}: Der Figuren-Editor kommt beim ersten Betreten nicht`);
      notes.push(`${p.name}: Der Figuren-Editor ${came ? 'kommt beim ersten Betreten' : 'kommt in dieser alten Welt nicht'}`);
    }
    await free(p);
  }));
}

// ---------- Tafeln ----------
const board = (name) => `${WIN} [data-view="${name}"]${name === 'avatar' ? '' : '[data-open="true"]'}`;
/** Ist die Tafel zu sehen? name = data-view, 'menu' ist das Spielmenü. ms: so lange darauf warten. */
export const view = (p, name, ms = 0) => (ms ? shown(p, name === 'menu' ? `${WIN} .glim-over .glim-panel` : board(name), ms).then(() => true, () => false)
  : p.page.locator(name === 'menu' ? `${WIN} .glim-over .glim-panel` : board(name)).first().isVisible());
const WAY_OUT = [`${WIN} .glim-over .glim-panel [data-act="resume"]`, `${board('avatar')} [data-act="save"]`, `${WIN} [data-view][data-open="true"] :is([data-act="close"], [data-key="close"])`];
/** Schließt offene Tafeln über ihren Knopf, wie es eine Spielerin täte, bevor sie weiterläuft. Jede Tafel ist ein gezählter Schritt. */
export async function free(p) {
  for (let i = 0; i < 6; i++) {
    let open = null;
    for (const sel of WAY_OUT) if (!open && await p.page.locator(sel).first().isVisible()) open = sel;
    if (!open) return;
    // Die letzte Auswahl passt auf jede Tafel: erst feststellen, welche offen ist, damit eine zweite dahinter nicht als dieselbe gilt
    const name = open === WAY_OUT[0] ? 'menu' : open === WAY_OUT[1] ? 'avatar' : await p.page.locator(open).first().evaluate((el) => el.closest('[data-view]').dataset.view);
    const button = open === WAY_OUT[2] ? `${board(name)} :is([data-act="close"], [data-key="close"])` : open;
    await tries(`${p.name}: Tafel „${name}“ schließen`, async () => {
      if (!await p.page.locator(button).first().isVisible()) return;
      await hit(p, button);
      await p.page.locator(button).first().waitFor({ state: 'hidden', timeout: 3000 }).catch(() => { throw new Error('bleibt nach dem Druck auf ihren Knopf offen'); });
    });
  }
  throw new Error(`${p.name}: Es gehen immer neue Tafeln auf`);
}

// ---------- Finger ----------
const send = (p, type, points) => p.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([id, [x, y]]) => ({ id, x, y, radiusX: 8, radiusY: 8, force: 1 })) });
async function finger(p, id, at) {
  const known = p.fingers.has(id);
  if (at) { p.fingers.set(id, at); await send(p, known ? 'touchMove' : 'touchStart', [...p.fingers]); return; }
  if (!known) return;
  p.fingers.delete(id);
  // Chromium vergleicht mit der vorigen Meldung: Fehlt ein Finger darin, ist er abgehoben
  if (p.fingers.size) await send(p, 'touchMove', [...p.fingers]); else await send(p, 'touchEnd', []);
}
const lift = async (p) => { for (const id of [...p.fingers.keys()]) await finger(p, id, null); };
const LEFT = 1, RIGHT = 2, BUTTON = 3;
/** Freie Stelle der Spielfläche nahe wish (Anteile der Fläche), auf der kein Knopf liegt, dazu die Maße der Fläche. */
const spot = (p, wish, half) => p.page.evaluate(([w, wish, half]) => {
  const layer = document.querySelector(`${w} .glim-touch`);
  if (!layer) return null;
  const r = layer.getBoundingClientRect(), found = [];
  for (let u = half === 'links' ? 0.08 : 0.54; u <= (half === 'links' ? 0.44 : 0.96); u += 0.03) {
    for (let v = 0.12; v <= 0.86; v += 0.04) {
      const at = [r.left + r.width * u, r.top + r.height * v], el = document.elementFromPoint(...at);
      if (el === layer || el?.closest('.glim-touch-stick')) found.push({ at, far: Math.hypot((u - wish[0]) * r.width, (v - wish[1]) * r.height) });
    }
  }
  found.sort((a, b) => a.far - b.far);
  return found.length ? { at: found[0].at, box: [r.left, r.top, r.right, r.bottom] } : null;
}, [WIN, wish, half]);
/** Mitte einer Touch-Fläche. Wirft, wenn sie fehlt, aus dem Bild ragt oder verdeckt ist. */
async function face(p, act) {
  const at = await p.page.evaluate(([w, act]) => {
    const el = document.querySelector(`${w} .glim-touch-btn[data-act="${act}"]`), r = el?.getBoundingClientRect();
    if (!r?.width) return 'fehlt';
    const x = r.x + r.width / 2, y = r.y + r.height / 2, top = document.elementFromPoint(x, y);
    return !top ? 'liegt außerhalb des Bilds' : el.contains(top) ? [x, y] : `ist verdeckt von ${top.className || top.tagName}`;
  }, [WIN, act]);
  if (typeof at === 'string') throw new Error(`${p.name}: Fläche „${act}“ ${at}`);
  return at;
}
/** Alle sichtbaren Touch-Flächen und die Leiste. → { flaechen, aus: [was nicht ganz, frei und über dem Dock im Bild liegt] } */
export async function faces(p) {
  return p.page.evaluate((w) => {
    const dock = document.getElementById('dock')?.getBoundingClientRect(), floor = dock?.height ? Math.min(dock.top, innerHeight) : innerHeight;
    const all = [...document.querySelectorAll(`${w} .glim-touch-btn, ${w} .glim-hud-slot`)].filter((n) => n.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
    return { flaechen: all.length, aus: all.filter((n) => {
      const r = n.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > floor || !n.contains(top);
    }).map((n) => n.dataset.act || `Platz ${Number(n.dataset.slot) + 1}`) };
  }, WIN);
}

// ---------- Umsehen ----------
/** Wie weit der Blick am Punkt vorbeigeht: [yaw, pitch] in rad. flat: nur die Himmelsrichtung zählt, der Blick soll waagrecht sein. */
const offset = (p, point, flat) => read(p, (d, [q, flat, eye]) => {
  const me = d.me(), dx = q[0] - me.pos[0], dz = q[2] - me.pos[2], dy = q[1] - me.pos[1] - eye;
  const yaw = Math.atan2(-dx, -dz) - me.yaw;
  return [Math.atan2(Math.sin(yaw), Math.cos(yaw)), (flat ? 0 : Math.atan2(dy, Math.hypot(dx, dz))) - me.pitch];
}, [point, flat, EYE]);
const locked = (p) => p.page.evaluate(() => !!document.pointerLockElement);
/** Klick ins Bild fängt die Maus. Kurz nach Esc verweigert Chromium das, dann klickt man wie am Gerät noch einmal. */
export async function capture(p) {
  if (await locked(p)) return;
  await free(p);
  await tries(`${p.name}: Klick fängt die Maus`, async () => {
    const box = await p.page.locator(`${WIN} .glim-play canvas`).first().boundingBox();
    p.at = [box.x + box.width / 2, box.y + box.height / 2];
    await p.page.mouse.click(...p.at);
    await p.page.waitForFunction(() => !!document.pointerLockElement, null, { timeout: 2000 });
  });
}
async function flick(p, dyaw, dpitch) {
  const by = [-dyaw / MOUSE, -dpitch / MOUSE];
  p.at = p.at.map((v, i) => v + by[i]);
  await p.page.mouse.move(...p.at, { steps: Math.max(1, Math.ceil(Math.max(...by.map(Math.abs)) / FLICK)) });
}
export async function turnMouse(p, point, { flat = false, tol = 0.006 } = {}) {
  await capture(p);
  await tries(`${p.name}: Blick mit der Maus`, async () => {
    let off;
    for (let i = 0; i < 8; i++) {
      off = await offset(p, point, flat);
      if (Math.abs(off[0]) <= tol && Math.abs(off[1]) <= tol) return;
      await flick(p, ...off);
      await frame(p);
    }
    throw new Error(`Blick weicht um ${off.map((v) => v.toFixed(3))} ab`);
  });
}
export async function turnTouch(p, point, { flat = false, tol = 0.01 } = {}) {
  if (!p.fingers.size) await free(p);
  await tries(`${p.name}: Blick mit dem Daumen`, async () => {
    let off, box = null;
    try {
      for (let i = 0; i < 24; i++) {
        off = await offset(p, point, flat);
        if (Math.abs(off[0]) <= tol && Math.abs(off[1]) <= tol) return;
        const by = off.map((v) => Math.max(-240, Math.min(240, -v / TOUCH)));
        let from = p.fingers.get(RIGHT);
        const inside = (at) => at[0] > (box[0] + box[2]) / 2 + 8 && at[0] < box[2] - 8 && at[1] > box[1] + 8 && at[1] < box[3] - 8;
        if (!from || !inside(from.map((v, k) => v + by[k]))) {              // Daumen neu ansetzen, so dass der Zug auf die Fläche passt
          await finger(p, RIGHT, null);
          const free = await spot(p, [by[0] > 0 ? 0.6 : 0.88, by[1] > 0 ? 0.2 : 0.45], 'rechts');
          if (!free) throw new Error('kein Platz für den rechten Daumen');
          ({ at: from, box } = free);
          await finger(p, RIGHT, from);
        }
        const steps = Math.max(2, Math.ceil(Math.hypot(...by) / 40));
        for (let k = 1; k <= steps; k++) await finger(p, RIGHT, from.map((v, n) => v + by[n] * k / steps));
        await frame(p);
      }
      throw new Error(`Blick weicht um ${off.map((v) => v.toFixed(3))} ab`);
    } finally { await finger(p, RIGHT, null); }
  });
}
/** Blick auf einen Weltpunkt, mit dem, was das Gerät hat. */
export const turn = (p, point, opt) => (p.touch ? turnTouch : turnMouse)(p, point, opt);

// ---------- Auslöser ----------
const KEY = { jump: 'Space', camera: 'KeyV', menu: 'Escape', gesture: 'KeyG', inventory: 'KeyE', photo: 'KeyP', suggest: 'KeyF', accept: 'KeyR', use: 'KeyQ', thread: 'KeyT', journal: 'KeyJ' };
const BUTTONS = { break: 'left', place: 'right' };
/** Drückt einen Auslöser und hält ihn. → loslassen() */
export async function hold(p, act) {
  if (p.touch) {
    await finger(p, BUTTON, await face(p, act));
    return () => finger(p, BUTTON, null);
  }
  if (BUTTONS[act]) {
    await capture(p);
    await p.page.mouse.down({ button: BUTTONS[act] });
    return () => p.page.mouse.up({ button: BUTTONS[act] });
  }
  await p.page.keyboard.down(KEY[act]);
  return () => p.page.keyboard.up(KEY[act]);
}
/** Ein kurzer Druck auf einen Auslöser: break · place · jump · use · accept · suggest · inventory · menu … */
export async function press(p, act) {
  const release = await hold(p, act);
  await frame(p);
  await release();
}
/** Nimmt einen Block oder Gegenstand der Leiste in die Hand: Ziffer am Computer, Tipp auf den Platz am Tablet. */
export async function choose(p, blockId) {
  const slot = (await read(p, (d) => d.bar())).indexOf(blockId);
  if (slot < 0) throw new Error(`${p.name}: ${blockId} liegt nicht auf der Leiste`);
  await tries(`${p.name}: ${blockId} in die Hand nehmen`, async () => {
    if (p.touch) await hit(p, `${WIN} .glim-hud-slot[data-slot="${slot}"]`); else await p.page.keyboard.press(`Digit${slot + 1}`);
    await p.page.locator(`${WIN} .glim-hud-slot.is-active[data-slot="${slot}"]`).waitFor({ timeout: 3000 });
  });
}

// ---------- Laufen ----------
/** Schaut in der Seite Bild für Bild zu, bis etwas zu tun ist: 'nah' · 'schief' (Kurs weicht mehr als bend ab) · 'fest' · 'zeit'.
 *  lean: Der Knüppel zeigt so weit neben die Blickrichtung. Liest nur. */
const watchWalk = (p, to, near, bend, lean = 0) => read(p, (d, [to, near, bend, lean]) => new Promise((resolve) => {
  const t0 = performance.now();
  let best = Infinity, bestAt = t0, still = 0;
  const step = () => {
    const me = d.me(), now = performance.now(), dx = to[0] - me.pos[0], dz = to[2] - me.pos[2], dist = Math.hypot(dx, dz);
    const off = Math.atan2(-dx, -dz) - me.yaw - lean, out = (how) => resolve({ how, dist, pos: me.pos, yaw: me.yaw, off: Math.atan2(Math.sin(off), Math.cos(off)) });
    if (dist < best - 0.05) { best = dist; bestAt = now; still = 0; } else still += 1;
    if (dist <= near) return out('nah');
    if (still > 45 && now - bestAt > 1500) return out('fest');                // Bilder und Zeit: Ein stockender Rechner ist kein Hindernis
    if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > bend) return out('schief');
    if (now - t0 > 4000) return out('zeit');
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}), [to, near, bend, lean]);
/** Wartet, bis die Figur steht (das Gastgerät sieht sich mit Verzögerung). → Ort */
const standing = (p) => read(p, (d) => new Promise((resolve) => {
  const t0 = performance.now();
  let last = d.me().pos, calm = 0;
  const step = () => {
    const now = d.me().pos;
    calm = Math.hypot(...now.map((v, i) => v - last[i])) < 0.004 ? calm + 1 : 0;
    last = now;
    if ((calm >= 8 && performance.now() - t0 > 250) || performance.now() - t0 > 5000) resolve(now); else requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}));
const level = (point) => [point[0], point[1] + EYE, point[2]];
const gap = (pos, to) => Math.hypot(pos[0] - to[0], pos[2] - to[2]);
const limit = (dist) => Date.now() + 15000 + (dist / SPEED) * 6000;

/** Eine gerade Strecke mit W, die Maus hält den Kurs. Eine Stufe hinauf geht mit der Leertaste. */
async function legKeys(p, to, up, tol, guest) {
  const { keyboard } = p.page;
  const stop = guest ? 0.75 : 0.4;
  let dist = gap(await standing(p), to);
  const end = limit(dist);
  while (dist > tol) {
    if (Date.now() > end) throw new Error(`kommt nicht bei ${to} an, es fehlen ${dist.toFixed(1)}`);
    await turnMouse(p, level(to), { flat: true, tol: 0.03 });
    if (up) await keyboard.down('Space');
    await keyboard.down('KeyW');
    try {
      if (dist <= stop + 0.25) await sleep(Math.max(30, (dist / SPEED) * 600));               // kleiner Schritt: ein Antippen der Taste
      else for (;;) {
        const now = await watchWalk(p, to, stop, 0.12);
        if (now.how === 'nah') break;
        if (now.how === 'fest') throw new Error(`hängt fest bei ${now.pos.map((v) => v.toFixed(1))} auf dem Weg nach ${to}`);
        if (now.how === 'schief') await flick(p, now.off, 0);
        if (Date.now() > end) throw new Error(`braucht zu lange nach ${to}`);
      }
    } finally { await keyboard.up('KeyW'); if (up) await keyboard.up('Space'); }
    dist = gap(await standing(p), to);
  }
}
/** Dieselbe Strecke am Knüppel: Der linke Daumen lenkt und wird vor dem Ziel sachter. sweep: Der rechte Daumen schaut sich dabei um. */
async function legStick(p, to, up, tol, sweep) {
  let dist = gap(await standing(p), to);
  const end = limit(dist);
  if (dist <= tol) return 0;
  if (Math.abs((await offset(p, level(to), true))[0]) > 0.5) await turnTouch(p, level(to), { flat: true, tol: 0.05 });
  let swung = 0, thumb = null, jump = null, yaw = await read(p, (d) => d.me().yaw);
  while (dist > tol) {
    const base = await spot(p, [0.22, 0.7], 'links');
    if (!base) throw new Error('kein Platz für den linken Daumen');
    try {
      await finger(p, LEFT, base.at);
      if (up) jump = await hold(p, 'jump');
      if (sweep) { const right = await spot(p, [0.75, 0.3], 'rechts'); if (!right) throw new Error('kein Platz für den rechten Daumen'); thumb = right.at; await finger(p, RIGHT, thumb); }
      for (let i = 0; ; i++) {
        const now = await read(p, (d) => d.me());
        const dx = to[0] - now.pos[0], dz = to[2] - now.pos[2], dir = wrap(Math.atan2(-dx, -dz) - now.yaw);
        dist = Math.hypot(dx, dz);
        if (dist <= tol * 0.7) break;
        if (thumb) swung += Math.abs(wrap(now.yaw - yaw));
        yaw = now.yaw;
        const push = STICK * Math.max(0.42, Math.min(1, dist / 1.6));
        await finger(p, LEFT, [base.at[0] - Math.sin(dir) * push, base.at[1] - Math.cos(dir) * push]);
        if (thumb) await finger(p, RIGHT, [thumb[0] + Math.sin((i + 1) / 2) * 70, thumb[1]]);
        const state = await watchWalk(p, to, dist > 2 ? 1.6 : tol * 0.7, thumb ? 0.02 : 0.12, dir);
        if (state.how === 'fest') throw new Error(`hängt fest bei ${state.pos.map((v) => v.toFixed(1))} auf dem Weg nach ${to}`);
        if (Date.now() > end) throw new Error(`braucht zu lange nach ${to}`);
      }
    } finally { await jump?.(); await lift(p); }
    dist = gap(await standing(p), to);
  }
  return swung;
}
async function walkWith(p, cell, { near = 0, sweep = false } = {}) {
  await free(p);
  return tries(`${p.name}: Weg nach ${cell.join(',')}`, async () => {
    await standing(p);
    const found = await route(p, cell, { near });
    if (!found || found.error) throw new Error(`kein Weg: ${J(found)}`);
    const guest = await read(p, (d) => d.role === 'guest');
    let swung = 0;
    for (const [i, point] of found.points.entries()) {
      const tol = i === found.points.length - 1 ? 0.45 : 0.4;
      if (p.touch) swung += await legStick(p, point.pos, point.up, tol, sweep); else await legKeys(p, point.pos, point.up, tol, guest);
    }
    const pos = await standing(p), goal = found.points.at(-1)?.pos;
    if (goal && (gap(pos, goal) > 0.75 || Math.abs(pos[1] - goal[1]) > 0.6)) throw new Error(`steht bei ${pos.map((v) => v.toFixed(1))} statt ${goal}`);
    return { pos, umgesehen: swung };
  });
}
/** Weg zu einer Zelle (Fußpunkt) mit Tasten und Maus. near: Eine begehbare Zelle in diesem Umkreis genügt. */
export const walkKeys = (p, cell, opt) => walkWith(p, cell, opt);
/** Weg zu einer Zelle mit dem Knüppel. sweep: schaut sich dabei mit dem rechten Daumen um. → { pos, umgesehen (rad) } */
export const walkStick = (p, cell, opt) => walkWith(p, cell, opt);
export const walk = walkWith;
/**
 * Läuft in eine Richtung neben dem Blick (rad, 0 geradeaus, + nach links), ohne sich umzudrehen, wie man einer Gefahr ausweicht. null hält an.
 * Am Computer mit W A S D auf 45° genau, am Tablet mit dem linken Daumen. → lenken(richtung)
 */
export function steer(p) {
  const down = new Set();
  let base = null;
  return async (dir) => {
    if (p.touch) {
      if (dir === null) { await finger(p, LEFT, null); base = null; return; }
      if (!base) { base = await spot(p, [0.22, 0.7], 'links'); if (!base) throw new Error('kein Platz für den linken Daumen'); await finger(p, LEFT, base.at); }
      await finger(p, LEFT, [base.at[0] - Math.sin(dir) * STICK, base.at[1] - Math.cos(dir) * STICK]);
      return;
    }
    const on = dir === null ? [] : [[Math.cos(dir), 'KeyW', 'KeyS'], [Math.sin(dir), 'KeyA', 'KeyD']].flatMap(([v, plus, minus]) => (v > 0.38 ? [plus] : v < -0.38 ? [minus] : []));
    for (const key of [...down]) if (!on.includes(key)) { down.delete(key); await p.page.keyboard.up(key); }
    for (const key of on) if (!down.has(key)) { down.add(key); await p.page.keyboard.down(key); }
  };
}
/** Läuft im Kreis, bis stop() aufgerufen wird: W gehalten, die Maus zieht zur Seite. */
export async function circle(p) {
  await turnMouse(p, level((await read(p, (d) => d.me())).pos.map((v, i) => v + (i === 0 ? 5 : 0))), { flat: true, tol: 0.05 });
  await p.page.keyboard.down('KeyW');
  let going = true;
  const job = (async () => { while (going) { await flick(p, -0.09, 0); await sleep(40); } })();
  return async () => { going = false; await job; await p.page.keyboard.up('KeyW'); await standing(p); };
}

// ---------- Bauen ----------
/** Dreht den Blick, bis die Zelle im Fadenkreuz liegt. point: Stelle darauf, sonst die Mitte. */
export async function aim(p, cell, point = cell.map((v) => v + 0.5)) {
  await turn(p, point);
  const target = await seen(p, (d, key) => { const t = d.target(); return t?.hit?.join() === key ? t : null; }, cell.join(), 2000);
  if (!target) throw new Error(`${p.name}: Im Fadenkreuz liegt ${J(await read(p, (d) => d.target()?.hit ?? null))} statt ${cell}`);
  return target;
}
const isBlock = (p, cell, id, ms) => seen(p, (d, [c, id]) => d.block(...c) === id && !d.pending(), [cell, id], ms);
/** Setzt einen Block auf die Oberseite der Zelle ground. → Zelle des neuen Blocks */
export async function setBlock(p, ground, blockId) {
  const cell = [ground[0], ground[1] + 1, ground[2]];
  await choose(p, blockId);
  await tries(`${p.name}: ${blockId} auf ${ground.join(',')} setzen`, async () => {
    if (await isBlock(p, cell, blockId, 0)) return;
    await aim(p, ground, [ground[0] + 0.5, ground[1] + 1, ground[2] + 0.5]);
    await press(p, 'place');
    if (!await isBlock(p, cell, blockId, 6000)) throw new Error(`steht nicht: ${J(await read(p, (d) => d.lastResult()))}`);
  });
  return cell;
}
/** Baut die Zelle ab und wartet, bis sie leer ist. */
export async function breakBlock(p, cell) {
  await tries(`${p.name}: ${cell.join(',')} abbauen`, async () => {
    if (await isBlock(p, cell, 'block.air', 0)) return;
    await aim(p, cell);
    await press(p, 'break');
    if (!await isBlock(p, cell, 'block.air', 6000)) throw new Error(`noch da: ${J(await read(p, (d) => d.lastResult()))}`);
  });
}
/** Sehen alle diesen Block an dieser Stelle? */
export const allSee = async (all, cell, id) => (await Promise.all(all.map((p) => isBlock(p, cell, id, 10000)))).every(Boolean);

// ---------- Geschichte und Dorf ----------
/** Läuft eine Szene, überspringen beide sie über ihren Knopf. */
export async function scenes(both, ms = 3000) {
  const curtain = (p) => p.page.locator(`${WIN} .glim-scene[data-open="true"]`).first();
  if (!await curtain(both[0]).waitFor({ state: 'visible', timeout: ms }).then(() => true, () => false)) return false;
  await Promise.all(both.map((p) => tries(`${p.name}: Szene überspringen`, async () => {
    if (!await curtain(p).isVisible()) return;
    await hit(p, `${WIN} .glim-scene [data-act="skip"]`);
    await curtain(p).waitFor({ state: 'hidden', timeout: 20000 });
  })));
  return true;
}
/** Wartet, bis done() etwas Wahres liefert. done liest selbst über read(). */
async function until(done, ms = 6000) {
  for (const end = Date.now() + ms; ;) { const v = await done(); if (v || Date.now() > end) return v || null; await sleep(40); }
}
/** Drückt „Benutzen“, sobald die Taste das Richtige täte, und wartet auf die Wirkung. */
export async function use(p, kind, done) {
  const offered = await seen(p, (d, kind) => { const u = d.use(); return (u?.kind ?? u?.panel) === kind && !d.pending(); }, kind, 3000);
  if (!offered) throw new Error(`„Benutzen“ täte hier ${J(await read(p, (d) => d.use()))} statt ${kind}`);
  await press(p, 'use');
  if (!await until(done)) throw new Error(`${kind} bleibt ohne Wirkung: ${J(await read(p, (d) => d.lastResult()))}`);
}
/** Zustimmung zu zweit: Beide gehen zum Leuchtpunkt und drücken dort „Benutzen“, bis der Kapitelschritt weiter ist. */
export async function goal(both, chapter, step) {
  const at = await seen(both[0], (d, [id, step]) => (d.records().story[id]?.step === step ? d.step()?.mark : null), [chapter, step]);
  if (!at) throw new Error(`Kein Ziel für ${step}: ${J(await read(both[0], (d, id) => [d.records().story[id], d.step()], chapter))}`);
  await Promise.all(both.map((p) => walk(p, at.map(Math.floor), { near: 2.2 })));
  // Steht jemand in einer Lücke, sagt es die Schrittkarte („Tritt einen Schritt …“): dann wie gebeten zur Seite, neben den Leuchtpunkt
  const inGap = (p) => p.page.locator(`${WIN} [data-ready="stuck"]`).first().textContent({ timeout: 800 }).then((t) => t.startsWith('Tritt'), () => false);
  for (const [i, p] of both.entries()) await tries(`${p.name}: aus der Lücke treten`, async () => {
    if (!await inGap(p)) return;
    await walk(p, [Math.floor(at[0]) - 1 + i, Math.floor(at[1]), Math.floor(at[2]) - 1]);
    await sleep(600);
    if (await inGap(p)) throw new Error('steht weiter in der Lücke');
  });
  const moved = (p) => read(p, (d, [id, step]) => d.records().story[id].step !== step, [chapter, step]);
  await Promise.all(both.map((p) => tries(`${p.name}: am Ziel „${step}“ zustimmen`, async () => {
    const agreed = async () => await moved(p) || await read(p, (d) => !!d.use()?.none);
    if (await moved(p)) return;
    await turn(p, [at[0] + 0.5, at[1] + 0.5, at[2] + 0.5], { tol: 0.03 });
    if (!await agreed()) await use(p, 'story.agree', agreed);
  })));
  if (!await until(() => moved(both[0]), 10000)) throw new Error(`Der Schritt ${step} geht nicht weiter: ${J(await read(both[0], (d, id) => d.records().story[id], chapter))}`);
}

const BEDS = [[-5, 20, -11], [-5, 20, -9]], BED_FROM = 720;
/** Beide gehen ins Bett, sobald es sie nimmt, und lesen am Morgen die Karte. morning(p) sieht sie sich vor dem Schließen an. → Kam sie? je Gerät */
export async function sleepTillMorning(both, morning = null) {
  const today = await read(both[0], (d) => d.day());
  await Promise.all(both.map((p, i) => walk(p, [BEDS[i][0] + 1, BEDS[i][1], BEDS[i][2]])));
  await until(() => read(both[0], (d, from) => d.time().minute > from, BED_FROM), 900000);
  const woke = (p) => read(p, (d, day) => d.day() > day, today), lies = async (p) => await woke(p) || await read(p, (d) => !!d.records().rest?.[d.actorId]);
  await Promise.all(both.map((p, i) => tries(`${p.name}: ins Bett`, async () => {
    if (await lies(p)) return;
    const [x, y, z] = BEDS[i];
    await aim(p, BEDS[i], [x + 0.7, y + 0.5, z + 0.5]);
    await use(p, 'rest.start', () => lies(p));
  })));
  if (!(await Promise.all(both.map((p) => until(() => woke(p), 20000)))).every(Boolean)) throw new Error(`Nach Tag ${today} wird es nicht Morgen`);
  const cards = await Promise.all(both.map((p) => view(p, 'summary', 8000)));
  if (morning) for (const [i, p] of both.entries()) if (cards[i]) await morning(p);
  await Promise.all(both.map(free));
  for (const p of both) if (await view(p, 'summary')) throw new Error(`${p.name}: Die Morgenkarte bleibt offen`);
  return cards;
}
export const key$ = (k) => `${WIN} [data-view="village"][data-open="true"] [data-key="${k}"]`;
/** Freie Zellen, von denen man der Person ins Gesicht sieht, die nächste zuerst: Am Markt stehen Pfosten und Theken dazwischen. */
const clearSpots = (p, at) => read(p, (d, at) => {
  const me = d.me().pos, y = Math.round(at[1]), air = (x, h, z) => d.block(Math.floor(x), h, Math.floor(z)) === 'block.air', out = [];
  for (let x = Math.floor(at[0]) - 3; x <= at[0] + 3; x++) for (let z = Math.floor(at[2]) - 3; z <= at[2] + 3; z++) {
    const [cx, cz] = [x + 0.5, z + 0.5], far = Math.hypot(cx - at[0], cz - at[2]);
    if (far < 1.2 || far > 3 || !air(cx, y, cz) || !air(cx, y + 1, cz) || ['block.air', 'block.water'].includes(d.block(x, y - 1, z))) continue;
    // Auch bei ungenauem Stand frei: drei Strahlen nebeneinander auf Augenhöhe
    const free = [-0.3, 0, 0.3].every((side) => Array.from({ length: 20 }, (_, i) => i / 20).every((k) => air(cx + (at[0] - cx) * k + side * (at[2] - cz) / far * (1 - k), y + 1, cz + (at[2] - cz) * k - side * (at[0] - cx) / far * (1 - k))));
    if (free) out.push([[x, y, z], Math.hypot(cx - me[0], cz - me[2])]);
  }
  return out.sort((a, b) => a[1] - b[1]).map(([cell]) => cell);
}, at);
/** Geht zu einer Person und spricht sie an, das Dorffenster steht danach offen. */
export async function visit(p, id) {
  await free(p);
  // Nachts stehen alle hinter ihren Häusern, bis neun sind sie unterwegs zum Markt: erst warten, bis die Person dort steht
  await tries(`${p.name}: ${id} ansprechen`, async (n) => {
    const at = await seen(p, (d, id) => new Promise((r) => { const a = d.people().find((x) => x.id === id)?.pos; setTimeout(() => { const b = d.people().find((x) => x.id === id)?.pos; r(a && b && d.time().minute >= 540 && Math.hypot(a[0] - b[0], a[2] - b[2]) < 0.05 ? b : null); }, 400); }), id, 240000);
    if (!at) throw new Error(`${id} steht nirgends still`);
    const spots = await clearSpots(p, at);
    if (!spots.length) throw new Error(`nirgends freie Sicht auf ${id}`);
    await walk(p, spots[Math.min(n - 1, spots.length - 1)]);
    await turn(p, [at[0], at[1] + 1.2, at[2]], { tol: 0.02 });
    if (!await seen(p, (d, id) => d.use()?.panel === 'village' && d.use().personId === id, id, 3000)) throw new Error(`im Blick liegt ${J(await read(p, (d) => d.use()))}`);
    await press(p, 'use');
    if (!await view(p, 'village', 5000)) throw new Error('Das Dorffenster geht nicht auf');
  });
}
export async function button(p, k, done) {
  await tries(`${p.name}: Knopf ${k}`, async () => {
    if (await done()) return;
    await hit(p, key$(k));
    if (!await until(done)) throw new Error(`ohne Wirkung: ${J(await read(p, (d) => d.lastResult()))}`);
  });
}
/** Kauft oder verkauft im offenen Laden. count null: alles, was geht. */
export async function trade(p, how, id, count = null) {
  const have = () => read(p, (d, id) => d.items()[id] ?? 0, id), before = await have(), want = how === 'buy' ? before + count : before - (count ?? before);
  await hit(p, key$(how));
  await hit(p, key$(`shop.${how}:${id}`));
  const box = `${WIN} [data-view="village"] .glim-village-pick`;
  if (count === null && before > 1) await hit(p, `${box} [data-act="max"]`);
  for (let i = 1; i < (count ?? 1); i++) await hit(p, `${box} [data-act="more"]`);
  await hit(p, `${box} [data-act="trade"]`);
  if (!await seen(p, (d, [id, want]) => (d.items()[id] ?? 0) === want && !d.pending(), [id, want], 6000)) throw new Error(`${p.name}: Handel mit ${id} gelingt nicht: ${await have()} statt ${want}`);
}

// ---------- Bericht ----------
export async function finish(t, run, metrics, logs, call) {
  const steps = await tries(), again = steps.filter((s) => s.versuche > 1 || s.rot);
  if (steps.length) t.note(`${steps.length} Schritte mit echter Bedienung, ${steps.filter((s) => s.versuche === 1).length} beim ersten Versuch`);
  for (const note of new Set(notes)) t.note(note);
  for (const s of steps) {
    if (s.rot) t.check(`Schritt „${s.schritt}“`, false, `rot nach ${s.versuche} ${s.versuche === 1 ? 'Versuch' : 'Versuchen'}: ${s.gruende.join(' | ')}`);
    else if (s.versuche > 1) t.note(`${s.versuche} Versuche: ${s.schritt} — ${s.gruende.join(' | ')}`);
  }
  const failed = t.done(logs);
  fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${short(JSON.stringify({ ...metrics, schritte: steps.length, wiederholt: again }, null, 2))}\n`);
  fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `Aufruf: GLIMMER_URL=${BASE} ${call}\nArbeitskopie: ${WHERE}\nNode ${process.version}\n\n${t.lines.join('\n')}\n`);
  console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
  return failed;
}
