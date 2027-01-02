// 7u-editor.mjs — Glimmertal 7U-Editor: Figuren-Editor und Gruppenreihe der Werkbank passen ins Fenster. Prüftor im Browser.
//
// Aufruf vom Wurzelverzeichnis der Arbeitskopie, ohne Fenster und stumm, unter der gemeinsamen Sperre:
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8044 GLIMMER_PLAYWRIGHT=<Projektwurzel>/plan/glimmertal/tests/node_modules/playwright \
//     python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/7u-editor.mjs
// oder über den Treiber: phase2-pruefen.py --phase 7 <lauf> 7u-editor. Belege: berichte/7u-editor/<Laufkennung>/.
//
// Ein Store-Profil: Der Store lädt und öffnet Glimmertal ohne Touch bei 1280 × 800 (Fenster, wie der Store es öffnet). Danach
// öffnet dasselbe Profil mit Touch: iPad Air quer 1180 × 820 (Fenster wie geöffnet und maximiert), Handy hochkant 390 × 844
// (fableOS öffnet unter 720 Pixel Breite maximiert) und quer 844 × 390 (maximiert, wie nach dem Drehen).
// Prüfhilfe: Figuren-Editor (ui/avatar.js) und Werkbank (ui/panels.js) hängen mit den Modulen der App dort, wo die Partie sie
// einhängt (.glim-stage > .glim-play), mit den Datensätzen der Musterwelt lindhain-drei-gaben-inhalt5 (wie play.js: records,
// eigenes Inventar, echte Figurenvorschau) und den Rezepten der Werkbank. Das Startmenü (.glim-over) ist solange verborgen.
// Eine echte Partie braucht zwei Profile mit Verbindung, die zeigt 7a (Szenen 7N und 7B).
//
// Je Größe:
//   Editor   „Zufall“, „Abbrechen“ und „Speichern“ ganz im sichtbaren Bereich des Editors und zuoberst (elementFromPoint an
//            Mitte und Ecken), vor und nach dem Tipp auf ein gesperrtes Stück (Strickjacke, Playwright rollt es dabei in den
//            Blick wie eine Spielerin). Der Hinweis dazu ist ganz lesbar: scrollHeight ≤ clientHeight, jede Textzeile liegt im
//            sichtbaren Bereich und zuoberst. Kein waagrechter Überlauf, alle Ziele ≥ 44 × 44. „Speichern“ per Klick oder Tipp an
//            der gemessenen Stelle (ohne Rollen) meldet das Aussehen ohne das gesperrte Stück. Dazu die Weste im Gepäck: wählbar,
//            ihr Hinweis (der längste) ganz lesbar, Fußzeile weiter sichtbar; gespeichert wird sie.
//   Werkbank Gruppenreihe: alle Knöpfe ≥ 44 × 44, Beschriftung nicht abgeschnitten, kein Knopf breiter als die halbe Reihe, solange
//            zwei Knöpfe nebeneinander Platz hätten, kein waagrechter Überlauf der Tafel. Antippen einer Gruppe filtert.
//   Am Computer zusätzlich: Fokusfolge mit Tab (Name, Zufall, Abbrechen, Speichern, dann je Gruppe der gewählte Knopf), Pfeile
//   wählen in der Gruppe, Esc bricht ab; in der Werkbank Tab durch die Gruppen in ihrer Folge, Pfeil rechts zur nächsten Gruppe,
//   Eingabe wählt. Gesperrte Schlüssel und gespeichertes Aussehen wie im Basisstand.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BASE, PLAN, WHERE, assertServer, desktop, openProfile, runDir, sleep, storeInstall, tally } from '../lib.mjs';
import { WIN } from './1i-licht-mess.mjs';

await assertServer();
const run = runDir('7u-editor');
const t = tally();
const portable = (text) => String(text).replaceAll(os.homedir(), '~');
const metrics = { address: BASE, checkout: WHERE, node: process.version, platform: process.platform, sizes: {} };
const logs = [];
const shots = [];
const J = (v) => JSON.stringify(v);
const FIXTURE = path.join(PLAN, 'tests/fixtures/saves/lindhain-drei-gaben-inhalt5.glimmertal.world');
const world = JSON.parse(fs.readFileSync(FIXTURE, 'utf8')).world;
const ACTOR = Object.keys(world.records.inventory)[0];
// Werkbank wie in 7a (Szene 7B): Putz, Sonnenblume, Honig, Glas und Kupfer im Gepäck
const KIT_7B = { 'block.plaster': 4, 'item.crop.sunflower': 1, 'item.honey': 1, 'block.glass': 1, 'item.ingot.copper': 2 };
const inventory = { items: { ...world.records.inventory[ACTOR].items } };
for (const [id, n] of Object.entries(KIT_7B)) inventory.items[id] = (inventory.items[id] || 0) + n;
// Editor: eigenes Inventar der Musterwelt und die Weste im Gepäck (wie 7a, Szene 7N im Dorf); sie trägt den längsten Hinweis
const EDITOR_INV = { items: { ...world.records.inventory[ACTOR].items, 'item.wear.weste': 1 } };
// Basisstand a61018f, dazu die Farben 16 bis 20 aus den Korrekturen: gesperrte Stücke mit diesen Datensätzen und Fokusfolge des Editors
const LOCKED = ['top.strickjacke', 'top.mantel', 'top.kittel', 'top.umhang', 'top.tracht',
  'topColor.12', 'topColor.13', 'topColor.14', 'topColor.15', 'topColor.16', 'topColor.17', 'topColor.18', 'topColor.19', 'topColor.20',
  'bottomColor.12', 'bottomColor.13', 'bottomColor.14', 'bottomColor.15', 'bottomColor.16', 'bottomColor.17', 'bottomColor.18', 'bottomColor.19', 'bottomColor.20',
  'extra.strohhut', 'extra.halstuch'];
const TAB_ORDER = ['name', 'random', 'cancel', 'save', 'body', 'skin', 'hair', 'hairColor', 'eyes', 'top', 'topColor', 'bottomColor', 'extra'];
// Seit Korrektur B14 steht vor „Alle“ der Schalter „Herstellbar“ (hier 'ready') und über der Reihe das Feld „Suchen“
const GROUPS = ['ready', 'all', 'nature', 'build', 'color', 'furniture', 'light', 'item'];
// Messwerte aus Teil 1 (Lauf 2026-12-07-01, vor der Hülle für geringe Höhe): die übrigen Größen bleiben dabei
const TEIL1_FILE = path.join(PLAN, 'berichte/7u-editor/2026-12-07-01/messwerte.json');
const TEIL1 = fs.existsSync(TEIL1_FILE) ? JSON.parse(fs.readFileSync(TEIL1_FILE, 'utf8')) : null;

const SIZES = [
  { id: 'desktop', label: 'Desktop 1280 × 800', width: 1280, height: 800, touch: false, max: false },
  { id: 'ipad-fenster', label: 'iPad Air quer 1180 × 820, Fenster', width: 1180, height: 820, touch: true, max: false },
  { id: 'ipad-max', label: 'iPad Air quer 1180 × 820, maximiert', width: 1180, height: 820, touch: true, max: true },
  { id: 'handy-hoch', label: 'Handy hochkant 390 × 844', width: 390, height: 844, touch: true, max: true },
  { id: 'handy-quer', label: 'Handy quer 844 × 390', width: 844, height: 390, touch: true, max: true },
];

// ---------- in der Seite ----------
/** Hängt Editor oder Werkbank dort ein, wo die Partie sie einhängt, mit den Modulen dieser App. */
const mount = (p, kind, arg) => p.page.evaluate(async ([kind, arg, win]) => {
  const base = new URL('assets/js/os/store/apps/glimmer/', document.baseURI).href;
  const glim = document.querySelector(`${win} .glim`);
  const u = window.__u7 ??= { events: [] };
  u.view?.dispose?.();
  glim.querySelector('.glim-over').style.visibility = 'hidden';
  let play = glim.querySelector('.glim-stage > .glim-play[data-u7]');
  if (!play) {
    play = document.createElement('div');
    play.className = 'glim-play';
    play.dataset.u7 = '';
    glim.querySelector('.glim-stage').append(play);
  }
  if (kind === 'avatar') {
    const { mountAvatar } = await import(base + 'ui/avatar.js');
    const { mountFigure } = await import(base + 'render/figure.js');
    u.view = mountAvatar(play, {
      look: arg.records.look[arg.actor], slot: 1, figure: mountFigure, records: arg.records, inventory: arg.inventory,
      onSave: (look) => u.events.push(['save', look]), onCancel: () => u.events.push(['cancel']),
    });
  } else if (kind === 'village') {
    // Teil 2: der Dorf-Dialog mit Laden (ui/village.js) nutzt dieselbe Hülle .glim-pan / .glim-pan-box
    const { mountVillagePanel } = await import(base + 'ui/village.js');
    const { createBlocks } = await import(base + 'content/blocks.js');
    const { shopView } = await import(base + 'sim/trade.js');
    const ctx = { state: { clock: { tick: 0 } }, world: { inBounds: () => true }, actor: { pos: [1, 1, 1] },
      config: { reach: 5, village: { personAt: (id) => ({ id, pos: [2, 1, 1] }) } } };
    u.view = mountVillagePanel(play, { blocks: createBlocks(), onAct: (k, x) => u.events.push([k, x]), onClose: () => u.events.push(['close']) });
    u.view.open({
      conversation: { id: 'rosweth', name: 'Rosweth', role: 'Gärtnerin', text: 'Heute duftet der Weg bis zur Tür.', reputation: 0,
        gift: { itemId: 'item.crop.carrot', text: 'Danke für die Möhre.' } },
      festival: { id: 'spring', name: 'Blütenfest', description: 'Trefft euch auf dem Dorfplatz.', here: true,
        share: { act: 'Ernte in den Korb legen', options: ['item.crop.carrot'], lend: { act: 'Jorins Äpfel in den Korb legen' }, mine: null, theirs: null, shared: false, old: false, missing: 'Es fehlt noch: von jeder drei Ernten.' } },
      shop: shopView(ctx, 'rosweth'), items: { 'item.crop.carrot': 2 }, coins: 200,
    });
  } else {
    const { mountPanels } = await import(base + 'ui/panels.js');
    const { blockTable } = await import(base + 'content/catalog.js');
    const { recipesAt } = await import(base + 'content/recipes.js');
    const { ITEMS } = await import(base + 'content/items.js');
    u.view = mountPanels(play, { blocks: blockTable(), onAct: (k, x) => u.events.push([k, x]), onClose: () => u.events.push(['close']) });
    const pos = [0, 20, 0];
    if (kind === 'craft') u.view.openCraft({ station: { id: 'workbench', name: 'Werkbank', pos }, recipes: recipesAt('workbench'), inventory: arg.inventory });
    // 7U-Editor Teil 2: Versandkiste (Katalog aus Waren mit Kaufpreis) und Gemeinschaftstruhe mit derselben Hülle
    else if (kind === 'crate') {
      u.view.openCrate({ pos, inventory: arg.inventory, shipping: { items: {} }, delivery: { items: {} }, order: { items: {} },
        catalog: ITEMS.filter((i) => i.buy > 0).slice(0, 12).map((i) => i.id), coins: 120 });
    } else {
      const ids = Object.keys(arg.inventory.items).slice(0, 4);
      u.view.openChest({ pos, inventory: arg.inventory, chest: Object.fromEntries(ids.map((id) => [id, 2])), transferMax: 20 });
    }
  }
  return getComputedStyle(play).position;
}, [kind, arg, WIN]);
const unmount = (p) => p.page.evaluate((win) => {
  const u = window.__u7;
  u?.view?.dispose?.();
  if (u) u.view = null;
  document.querySelector(`${win} .glim-play[data-u7]`)?.remove();
  const over = document.querySelector(`${win} .glim-over`);
  if (over) over.style.visibility = '';
}, WIN);
const events = (p) => p.page.evaluate(() => (window.__u7?.events ?? []).splice(0));

/** Geometrie in der Seite: sichtbarer Teil (Schnitt mit allen Vorfahren, die abschneiden, und dem Bild), zuoberst? */
const GEO = `
  const rect = (r) => ({ l: r.left, t: r.top, r: r.right, b: r.bottom });
  const cut = (a, b) => ({ l: Math.max(a.l, b.l), t: Math.max(a.t, b.t), r: Math.min(a.r, b.r), b: Math.min(a.b, b.b) });
  const clip = (el) => {
    let v = { l: 0, t: 0, r: innerWidth, b: innerHeight };
    for (let a = el.parentElement; a; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
      const r = a.getBoundingClientRect();
      v = cut(v, { l: r.left + a.clientLeft, t: r.top + a.clientTop, r: r.left + a.clientLeft + a.clientWidth, b: r.top + a.clientTop + a.clientHeight });
    }
    return v;
  };
  const inside = (r, v) => r.l >= v.l - 0.5 && r.t >= v.t - 0.5 && r.r <= v.r + 0.5 && r.b <= v.b + 0.5;
  const onTop = (el, r) => [[0.5, 0.5], [0.12, 0.2], [0.88, 0.2], [0.12, 0.8], [0.88, 0.8]].every(([fx, fy]) => {
    const hit = document.elementFromPoint(r.l + (r.r - r.l) * fx, r.t + (r.b - r.t) * fy);
    return !!hit && el.contains(hit);
  });
  const box = (el) => { const r = rect(el.getBoundingClientRect()); return { ...r, w: r.r - r.l, h: r.b - r.t }; };
  const round = (r) => Object.fromEntries(Object.entries(r).map(([k, x]) => [k, typeof x === 'number' ? Math.round(x * 10) / 10 : x]));
`;
const measureEditor = (p) => p.page.evaluate(([win, GEO]) => {
  const fn = new Function('win', `${GEO}
  const av = document.querySelector(win + ' .glim-av');
  if (!av) return null;
  const foot = ['random', 'cancel', 'save'].map((act) => {
    const b = av.querySelector('[data-act="' + act + '"]');
    const r = box(b);
    return { act, ...round(r), shown: inside(r, clip(b)), top: onTop(b, r) };
  });
  const hint = av.querySelector('.glim-av-hint');
  const range = document.createRange();
  range.selectNodeContents(hint);
  const view = clip(hint);
  const lines = [...range.getClientRects()].filter((r) => r.width > 1).map((r) => {
    const q = rect(r);
    const hit = document.elementFromPoint((q.l + q.r) / 2, (q.t + q.b) / 2);
    return { ...round(q), shown: inside(q, view), top: !!hit && hint.contains(hit) };
  });
  const scrollers = [av, ...av.querySelectorAll('*')].filter((e) => {
    const cs = getComputedStyle(e);
    return /(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 1;
  }).map((e) => ({ cls: e.className, scrollHeight: e.scrollHeight, clientHeight: e.clientHeight, scrollTop: Math.round(e.scrollTop) }));
  const wide = [av, ...av.querySelectorAll('*')].filter((e) => {
    const cs = getComputedStyle(e);
    return cs.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1;
  }).map((e) => e.className + ' ' + e.scrollWidth + '>' + e.clientWidth);
  const small = [...av.querySelectorAll('button, input')].map((b) => ({ b, r: box(b) })).filter(({ r }) => r.w < 44 || r.h < 44)
    .map(({ b, r }) => (b.dataset.act || b.dataset.value || b.dataset.field) + ' ' + Math.round(r.w) + '×' + Math.round(r.h));
  // Namensfeld beim Öffnen ganz sichtbar und zuoberst; Titel, Name und Vorschau überdecken sich nicht mit der Auswahl
  const name = av.querySelector('input[data-field="name"]');
  const nameBox = box(name);
  const parts = [...av.querySelector('.glim-av-side').children].filter((e) => !e.matches('.glim-av-dock')).flatMap((e) => (getComputedStyle(e).display === 'contents' ? [...e.children] : [e]));
  const main = box(av.querySelector('.glim-av-main'));
  const overlap = parts.flatMap((e) => [...e.children, e]).filter((e) => !e.matches('.glim-av-dock, .glim-av-dock *')).map((e) => ({ e, r: box(e) }))
    .filter(({ r }) => r.w > 0 && r.h > 0 && Math.min(r.r, main.r) - Math.max(r.l, main.l) > 1 && Math.min(r.b, main.b) - Math.max(r.t, main.t) > 1)
    .map(({ e }) => e.className || e.tagName);
  return {
    editor: round(box(av)), window: round(box(document.querySelector(win + ' .glim'))), foot,
    name: { ...round(nameBox), shown: inside(nameBox, clip(name)), top: onTop(name, nameBox) }, overlap,
    stage: round(box(av.querySelector('.glim-av-stage'))),
    hint: { text: hint.textContent, scrollHeight: hint.scrollHeight, clientHeight: hint.clientHeight, ...round(box(hint)), lines },
    scrollers, wide, small, layout: getComputedStyle(av.querySelector('.glim-av-in')).gridTemplateColumns,
  };
  `);
  return fn(win);
}, [WIN, GEO]);
const measureGroups = (p) => p.page.evaluate(([win, GEO]) => {
  const fn = new Function('win', `${GEO}
  const pan = document.querySelector(win + ' [data-view="craft"][data-open="true"]');
  const row = pan.querySelector('.glim-pan-groups');
  const rowBox = box(row);
  const style = getComputedStyle(row);
  const gap = parseFloat(style.columnGap) || 0;
  const inner = rowBox.w - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const buttons = [...row.querySelectorAll('button')].map((b) => {
    const r = box(b);
    // natürliche Breite: Beschriftung in einer Zeile samt Innenabstand und Rahmen
    const probe = b.cloneNode(true);
    Object.assign(probe.style, { position: 'absolute', visibility: 'hidden', width: 'max-content', flex: 'none', maxWidth: 'none', minWidth: '0' });
    row.append(probe);
    const natural = probe.getBoundingClientRect().width;
    probe.remove();
    return { group: b.dataset.group || b.dataset.act, ...round(r), natural: Math.round(natural * 10) / 10, clipped: b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1 };
  });
  const lines = [];
  for (const b of buttons) {
    const line = lines.find((l) => Math.abs(l.t - b.t) < 4);
    if (line) line.groups.push(b.group); else lines.push({ t: b.t, groups: [b.group] });
  }
  const minNatural = Math.min(...buttons.map((b) => Math.max(44, b.natural)));
  const twoFit = 2 * minNatural + gap <= inner + 0.5;
  const boxEl = pan.querySelector('.glim-pan-box');
  return {
    row: round(rowBox), inner: Math.round(inner * 10) / 10, gap, twoFit, lines: lines.map((l) => l.groups),
    buttons, wide: buttons.filter((b) => twoFit && b.w > inner / 2 + 0.5).map((b) => b.group + ' ' + b.w + ' > ' + Math.round(inner / 2)),
    small: buttons.filter((b) => b.w < 44 || b.h < 44).map((b) => b.group + ' ' + b.w + '×' + b.h),
    clipped: buttons.filter((b) => b.clipped).map((b) => b.group),
    overflow: boxEl.scrollWidth > boxEl.clientWidth + 1 || row.scrollWidth > row.clientWidth + 1,
    pressed: pan.dataset.group,
    // nur zur Auskunft (nicht Teil des Tors): sichtbarer Anteil der Reihe beim Öffnen, Höhe der rollenden Liste
    rowVisible: Math.round(Math.max(0, Math.min(rowBox.b, clip(row).b) - Math.max(rowBox.t, clip(row).t)) / rowBox.h * 100),
    bodyHeight: Math.round(pan.querySelector('.glim-pan-body').clientHeight),
  };
  `);
  return fn(win);
}, [WIN, GEO]);

/** Lage eines Elements der offenen Tafel: ganz sichtbar, zuoberst, Größe; dazu, ob die ganze Tafel rollt. */
const measureTarget = (p, sel) => p.page.evaluate(([win, GEO, sel]) => {
  const fn = new Function('win', 'sel', `${GEO}
  const el = document.querySelector(sel);
  if (!el) return null;
  const r = box(el);
  return { ...round(r), shown: inside(r, clip(el)), top: onTop(el, r) };
  `);
  return fn(win, sel);
}, [WIN, GEO, sel]);
const measurePanel = (p, view) => p.page.evaluate(([win, GEO, view]) => {
  const fn = new Function('win', 'view', `${GEO}
  const pan = document.querySelector(win + ' [data-view="' + view + '"][data-open="true"]');
  const b = pan.querySelector('.glim-pan-box');
  const body = pan.querySelector('.glim-pan-body');
  const wide = [b, ...b.querySelectorAll('*')].filter((e) => getComputedStyle(e).overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1)
    .map((e) => e.className + ' ' + e.scrollWidth + '>' + e.clientWidth);
  const small = [...b.querySelectorAll('button')].map((x) => ({ x, r: box(x) })).filter(({ r }) => r.w < 44 || r.h < 44)
    .map(({ x, r }) => (x.dataset.act + ':' + (x.dataset.group || x.dataset.recipe || x.dataset.item || x.dataset.tab || '')) + ' ' + Math.round(r.w) + '×' + Math.round(r.h));
  return { box: round(box(b)), boxScrolls: getComputedStyle(b).overflowY !== 'hidden' && b.scrollHeight > b.clientHeight + 1,
    boxScroll: [b.scrollHeight, b.clientHeight], bodyHeight: Math.round(body.clientHeight), wide, small };
  `);
  return fn(win, view);
}, [WIN, GEO, view]);

// ---------- Ablauf je Größe ----------
const shot = async (p, size, name) => {
  await sleep(350);
  const file = path.join(run.dir, `${size.id}-${name}.jpg`);
  await p.page.screenshot({ path: file, type: 'jpeg', quality: 82 }).catch(() => {});
  if (fs.existsSync(file)) shots.push(path.basename(file));
};
const press = async (p, size, r) => {
  const x = (r.l + r.r) / 2;
  const y = (r.t + r.b) / 2;
  if (size.touch) await p.page.touchscreen.tap(x, y); else await p.page.mouse.click(x, y);
};
const AV = `${WIN} .glim-av`;

async function editorAt(p, size) {
  const P = `${size.label} · Editor: `;
  const m = { };
  await mount(p, 'avatar', { records: world.records, actor: ACTOR, inventory: EDITOR_INV });
  await p.page.waitForSelector(AV);
  await sleep(300);
  const locked = await p.page.evaluate(() => window.__u7.view.debug.locked);
  t.check(`${P}gesperrte Stücke wie im Basisstand (${LOCKED.length})`, J(locked) === J(LOCKED), J(locked));
  const look0 = await p.page.evaluate(() => window.__u7.view.debug.look);
  m.start = await measureEditor(p);
  const footOk = (x) => x.foot.every((b) => b.shown && b.top && b.w >= 44 && b.h >= 44);
  t.check(`${P}Zufall, Abbrechen, Speichern ganz sichtbar und zuoberst, ohne Rollen`, footOk(m.start), J(m.start.foot));
  t.check(`${P}Namensfeld beim Öffnen ganz sichtbar und zuoberst, nichts überdeckt die Auswahl`, m.start.name.shown && m.start.name.top && m.start.overlap.length === 0,
    J({ name: m.start.name, overlap: m.start.overlap }));
  await shot(p, size, 'editor');
  // Tipp auf das gesperrte Stück: Playwright rollt es in den Blick, wie eine Spielerin es tut
  const lockedBtn = `${AV} [data-field="top"] [data-value="strickjacke"]`;
  if (size.touch) await p.page.tap(lockedBtn, { force: true }); else await p.page.click(lockedBtn, { force: true });
  await sleep(250);
  const look1 = await p.page.evaluate(() => window.__u7.view.debug.look);
  m.locked = await measureEditor(p);
  const h = m.locked.hint;
  t.check(`${P}gesperrtes Stück nicht gewählt, Hinweis nennt die Herkunft`, look1.top === look0.top && /^Strickjacke ist noch nicht freigeschaltet\. Webstuhl: 3 Wolle\.$/.test(h.text), J({ top: look1.top, hint: h.text }));
  t.check(`${P}Hinweis ganz lesbar (scrollHeight ≤ clientHeight, jede Zeile sichtbar und zuoberst)`,
    h.scrollHeight <= h.clientHeight + 1 && h.lines.length >= 1 && h.lines.every((l) => l.shown && l.top), J({ scrollHeight: h.scrollHeight, clientHeight: h.clientHeight, lines: h.lines }));
  t.check(`${P}nach dem Tipp: Fußzeile weiter ganz sichtbar und zuoberst`, footOk(m.locked), J(m.locked.foot));
  t.check(`${P}kein waagrechter Überlauf`, m.locked.wide.length === 0 && m.start.wide.length === 0, J([...m.start.wide, ...m.locked.wide]));
  t.check(`${P}alle Ziele ≥ 44 × 44`, m.locked.small.length === 0, J(m.locked.small));
  await shot(p, size, 'editor-gesperrt');
  if (!size.touch) await keyboardEditor(p, P);
  // Weste im Gepäck: wählbar, der längste Hinweis (Gepäck) ganz lesbar
  const westeBtn = `${AV} [data-field="top"] [data-value="weste"]`;
  if (size.touch) await p.page.tap(westeBtn); else await p.page.click(westeBtn);
  await sleep(250);
  const look2 = await p.page.evaluate(() => window.__u7.view.debug.look);
  m.carried = await measureEditor(p);
  const c = m.carried.hint;
  t.check(`${P}Weste aus dem Gepäck gewählt, langer Hinweis ganz lesbar, Fußzeile ganz sichtbar`,
    look2.top === 'weste' && /^Weste liegt in deinem Gepäck\. Mit „Speichern“ ziehst du es an/.test(c.text) && c.scrollHeight <= c.clientHeight + 1
    && c.lines.length >= 1 && c.lines.every((l) => l.shown && l.top) && footOk(m.carried), J({ top: look2.top, lines: c.lines.length, hint: c, foot: m.carried.foot }));
  await shot(p, size, 'editor-gepaeck');
  // Speichern an der gemessenen Stelle, ohne zu rollen
  await events(p);
  await press(p, size, m.carried.foot.find((b) => b.act === 'save'));
  await sleep(200);
  const ev = await events(p);
  const gone = !(await p.page.$(AV));
  t.check(`${P}${size.touch ? 'Tipp' : 'Klick'} auf „Speichern“ meldet das gewählte Aussehen (Weste, nicht die gesperrte Strickjacke) und schließt`,
    ev.length === 1 && ev[0][0] === 'save' && J(ev[0][1]) === J({ ...look1, top: 'weste' }) && gone, J({ ev, gone }));
  await unmount(p);
  return m;
}

async function keyboardEditor(p, P) {
  // Fokusfolge mit Tab: vom Namensfeld durch die Fußzeile in die Gruppen
  await p.page.focus(`${AV} input[data-field="name"]`);
  const order = [];
  for (let i = 0; i < TAB_ORDER.length; i++) {
    order.push(await p.page.evaluate(() => {
      const a = document.activeElement;
      return a.dataset.act || a.dataset.field || a.parentElement?.dataset.field || a.tagName;
    }));
    await p.page.keyboard.press('Tab');
  }
  t.check(`${P}Fokusfolge mit Tab wie im Basisstand`, J(order) === J(TAB_ORDER), J(order));
  await p.page.focus(`${AV} [data-field="body"] [aria-checked="true"]`);
  const b0 = await p.page.evaluate(() => window.__u7.view.debug.look.body);
  await p.page.keyboard.press('ArrowRight');
  const b1 = await p.page.evaluate(() => ({ body: window.__u7.view.debug.look.body, focus: document.activeElement.dataset.value }));
  await p.page.keyboard.press('ArrowLeft');
  const b2 = await p.page.evaluate(() => window.__u7.view.debug.look.body);
  t.check(`${P}Pfeile wählen in der Gruppe und halten den Fokus`, b1.body !== b0 && b1.focus === b1.body && b2 === b0, J({ b0, b1, b2 }));
  // Esc bricht ab (eigener Editor, damit das Speichern danach am frischen Editor geprüft wird)
  await events(p);
  await p.page.keyboard.press('Escape');
  await sleep(200);
  const ev = await events(p);
  t.check(`${P}Esc bricht ab`, J(ev) === J([['cancel']]) && !(await p.page.$(AV)), J(ev));
  await mount(p, 'avatar', { records: world.records, actor: ACTOR, inventory: EDITOR_INV });
  await p.page.waitForSelector(AV);
  await p.page.click(`${AV} [data-field="top"] [data-value="strickjacke"]`, { force: true });
  await sleep(200);
}

async function craftAt(p, size) {
  const P = `${size.label} · Werkbank: `;
  const board = `${WIN} [data-view="craft"][data-open="true"]`;
  await mount(p, 'craft', { inventory });
  await p.page.waitForSelector(board);
  const pick = async (sel) => (size.touch ? p.page.tap(sel) : p.page.click(sel));
  await pick(`${board} [data-act="group"][data-group="light"]`);
  await pick(`${board} [data-act="recipe"][data-recipe="recipe.candle"]`);
  await sleep(150);
  const g = await measureGroups(p);
  const shown = await p.page.$$eval(`${board} [data-act="recipe"]`, (bs) => bs.map((b) => b.dataset.recipe));
  t.check(`${P}„Herstellbar“ und sieben Gruppen in fester Folge, „Licht“ gewählt filtert die Rezepte`,
    J(g.buttons.map((b) => b.group)) === J(GROUPS) && g.pressed === 'light' && shown.includes('recipe.candle') && !shown.includes('recipe.chair'), J({ groups: g.buttons.map((b) => b.group), pressed: g.pressed, n: shown.length }));
  t.check(`${P}Gruppenknöpfe ≥ 44 × 44, Beschriftung ganz`, g.small.length === 0 && g.clipped.length === 0, J({ small: g.small, clipped: g.clipped }));
  t.check(`${P}kein Gruppenknopf breiter als die halbe Reihe (zwei passen nebeneinander: ${g.twoFit})`, g.wide.length === 0, J({ wide: g.wide, lines: g.lines, inner: g.inner }));
  t.check(`${P}kein waagrechter Überlauf`, !g.overflow);
  t.note(`${P}Zeilen ${J(g.lines)}, Reihe zu ${g.rowVisible} % im Blick, rollende Liste ${g.bodyHeight} px hoch (Auskunft)`);
  await shot(p, size, 'werkbank');
  if (!size.touch) {
    await p.page.focus(`${board} [data-act="ready"]`);
    const order = [];
    for (let i = 0; i < GROUPS.length; i++) {
      order.push(await p.page.evaluate(() => document.activeElement.dataset.group || document.activeElement.dataset.act || ''));
      await p.page.keyboard.press('Tab');
    }
    t.check(`${P}Tab durch die Gruppen in ihrer Folge`, J(order) === J(GROUPS), J(order));
    await p.page.focus(`${board} [data-act="group"][data-group="all"]`);
    await p.page.keyboard.press('ArrowRight');
    const next = await p.page.evaluate(() => document.activeElement.dataset.group);
    await p.page.keyboard.press('Enter');
    const now = await p.page.evaluate((b) => document.querySelector(b).dataset.group, board);
    t.check(`${P}Pfeil rechts von „Alle“ zu „Natur“, Eingabe wählt`, next === 'nature' && now === 'nature', J({ next, now }));
    await pick(`${board} [data-act="group"][data-group="light"]`);        // die Auswahl (Kerzen) bleibt beim Gruppenwechsel
  }
  // Teil 2: alles erreichbar (bei geringer Höhe durch Rollen der ganzen Tafel), Herstellen per Tipp
  const panel = await reachAll(p, size, 'craft', P, [
    ['Gruppe „Alle“', '[data-act="group"][data-group="all"]'], ['Gruppe „Gegenstände“', '[data-act="group"][data-group="item"]'],
    ['Rezept „Kerzen“', '[data-act="recipe"][data-recipe="recipe.candle"]'], ['„+“', '[data-act="more"]'],
    ['„Herstellen“', '[data-act="make"]'], ['„Fertig“', '[data-act="done"]']]);
  if (size.id === 'handy-quer' || size.id === 'desktop') await shot(p, size, 'werkbank-unten');
  await events(p);
  await pick(`${board} [data-act="make"]`);
  const ev = await events(p);
  t.check(`${P}${size.touch ? 'Tipp' : 'Klick'} auf „Herstellen“ meldet craft.make für Kerzen`, J(ev) === J([['craft.make', { recipeId: 'recipe.candle', pos: [0, 20, 0], count: 1 }]]), J(ev));
  await unmount(p);
  return { ...g, panel };
}

/** Rollt jedes Ziel in den Blick wie eine Spielerin und misst es; der Schließen-Knopf bleibt dabei sichtbar. */
async function reachAll(p, size, view, P, targets) {
  const board = `${WIN} [data-view="${view}"][data-open="true"]`;
  const out = { start: await measurePanel(p, view), targets: {} };
  const bad = [];
  for (const [label, sel] of targets) {
    await p.page.locator(`${board} ${sel}`).first().scrollIntoViewIfNeeded();
    await sleep(60);
    const m = await measureTarget(p, `${board} ${sel}`);
    const close = await measureTarget(p, `${board} [data-act="close"]`);
    out.targets[label] = { ...m, close: close.shown && close.top };
    if (!m || !m.shown || !m.top || m.w < 44 || m.h < 44 || !close.shown || !close.top) bad.push({ label, m, close: { shown: close.shown, top: close.top } });
  }
  out.end = await measurePanel(p, view);
  t.check(`${P}erreichbar und zuoberst (≥ 44 × 44), Schließen-Knopf dabei sichtbar: ${targets.map(([l]) => l).join(', ')}`, bad.length === 0, J(bad));
  t.check(`${P}kein waagrechter Überlauf, alle Knöpfe ≥ 44 × 44`, [...out.start.wide, ...out.end.wide].length === 0 && [...out.start.small, ...out.end.small].length === 0,
    J({ wide: [...out.start.wide, ...out.end.wide], small: [...out.start.small, ...out.end.small] }));
  if (size.id !== 'handy-quer') t.check(`${P}Tafel rollt nicht als Ganzes (Darstellung wie bisher)`, !out.start.boxScrolls, J(out.start.boxScroll));
  else t.note(`${P}ganze Tafel rollt: ${out.start.boxScrolls} (${J(out.start.boxScroll)}), Liste ${out.start.bodyHeight} px`);
  return out;
}

async function storeAt(p, size, kind) {
  const label = kind === 'crate' ? 'Versandkiste' : 'Gemeinschaftstruhe';
  const P = `${size.label} · ${label}: `;
  const board = `${WIN} [data-view="${kind}"][data-open="true"]`;
  await mount(p, kind, { inventory });
  await p.page.waitForSelector(board);
  const pick = async (sel) => (size.touch ? p.page.tap(`${board} ${sel}`) : p.page.click(`${board} ${sel}`));
  let act;
  let targets;
  if (kind === 'crate') {
    await pick('[data-act="tab"][data-tab="order"]');
    await pick('[data-act="item"][data-area="order"]');
    act = '[data-act="order"]';
    targets = [['Bereich „Bestellen“', '[data-act="tab"][data-tab="order"]'], ['erste Ware', '[data-act="item"][data-area="order"]'], ['„+“', '[data-act="more"]'],
      ['„Bestellen“', act], ['„Fertig“', '[data-act="done"]']];
  } else {
    await pick('[data-act="item"][data-area="stored"]');
    act = '[data-act="take"]';
    targets = [['erstes Stück der Truhe', '[data-act="item"][data-area="stored"]'], ['letztes Stück im Inventar', '[data-act="item"][data-area="store"] >> nth=-1'],
      ['„Entnehmen“', act], ['„Fertig“', '[data-act="done"]']];
  }
  const panel = await reachAll(p, size, kind, P, targets.map(([l, sel]) => [l, sel.replace(' >> nth=-1', ':last-of-type')]));
  if (size.id === 'handy-quer' || size.id === 'desktop') await shot(p, size, kind === 'crate' ? 'versandkiste-unten' : 'truhe-unten');
  await events(p);
  await pick(act);
  const ev = await events(p);
  const want = kind === 'crate' ? 'order.place' : 'chest.take';
  t.check(`${P}${size.touch ? 'Tipp' : 'Klick'} auf ${targets.find(([, s]) => s === act)[0]} meldet ${want}`, ev.length === 1 && ev[0][0] === want && ev[0][1].count === 1, J(ev));
  await unmount(p);
  return panel;
}

/** Teil 2: Dorf-Dialog mit Laden — dieselbe Hülle, also dieselbe Regel bei geringer Höhe. */
async function villageAt(p, size) {
  const P = `${size.label} · Dorf-Dialog mit Laden: `;
  const board = `${WIN} [data-view="village"][data-open="true"]`;
  await mount(p, 'village');
  await p.page.waitForSelector(board);
  const talk = '[data-key="village.talk:"]';
  const targets = [['„Reden“', talk], ['Bereich „Kaufen“', '[data-key="buy"]'], ['letzte Ware', '.glim-village-shop .glim-pan-list button:last-of-type'],
    ['Festbeitrag', '[data-key^="village.festival:"]']];
  const panel = await reachAll(p, size, 'village', P, targets);
  if (size.id === 'handy-quer' || size.id === 'desktop') await shot(p, size, 'dorf-unten');
  await events(p);
  await (size.touch ? p.page.tap(`${board} ${talk}`) : p.page.click(`${board} ${talk}`));
  const ev = await events(p);
  t.check(`${P}${size.touch ? 'Tipp' : 'Klick'} auf „Reden“ meldet village.talk`, ev.length === 1 && ev[0][0] === 'village.talk', J(ev));
  await unmount(p);
  return panel;
}

async function maximize(p) {
  const win = p.page.locator(WIN);
  if (!(await win.evaluate((w) => w.classList.contains('is-max')))) await p.page.dblclick(`${WIN} .win-bar`, { position: { x: 200, y: 10 } });
  await p.page.waitForFunction((sel) => document.querySelector(sel)?.classList.contains('is-max'), WIN, { timeout: 5000 });
}
async function restore(p) {
  const win = p.page.locator(WIN);
  if (await win.evaluate((w) => w.classList.contains('is-max'))) await p.page.dblclick(`${WIN} .win-bar`, { position: { x: 200, y: 10 } });
  await p.page.waitForFunction((sel) => !document.querySelector(sel)?.classList.contains('is-max'), WIN, { timeout: 5000 });
}

async function sizeRun(p, size) {
  await p.page.setViewportSize({ width: size.width, height: size.height });
  await sleep(300);
  if (size.max) await maximize(p); else if (size.width >= 720) await restore(p);
  await sleep(400);
  if (size.id === 'handy-quer') await p.page.tap(`${WIN} .glim-turn [data-act="sideways"]`);      // „Bitte hochkant“ (B15): trotzdem weiter
  const win = await p.page.evaluate((w) => { const r = document.querySelector(`${w} .glim`).getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }, WIN);
  t.note(`${size.label}: Spielfläche im Fenster ${win[0]} × ${win[1]}`);
  const editor = await editorAt(p, size);
  const groups = await craftAt(p, size);
  const crate = await storeAt(p, size, 'crate');
  const chest = await storeAt(p, size, 'chest');
  const village = await villageAt(p, size);
  // Teil 2: in allen Größen außer Handy quer bleibt die Werkbank bei den Messwerten aus Teil 1
  const before = TEIL1?.sizes?.[size.id]?.groups;
  // Die Werkbank liegt mittig: Ein höheres Fenster schiebt sie um die Hälfte. Seit B3 öffnet das iPad-Fenster in der gewünschten
  // Höhe (646 statt 626), weil die Sitzung nicht mehr die am Computer verkleinerte Größe behält.
  const shift = before ? (win[1] - TEIL1.sizes[size.id].window[1]) / 2 : 0;
  if (before && size.id !== 'handy-quer') {
    // B14: ein Feld mehr in der Reihe, die Reihe rückt unter das Suchfeld. Spalten, Breiten und Zeilenabstand bleiben, die Liste wird nicht kürzer.
    const cols = Math.max(...before.lines.map((l) => l.length)), step = 50, top = groups.buttons[0].t;
    const lines = Array.from({ length: Math.ceil(GROUPS.length / cols) }, (_, i) => GROUPS.slice(i * cols, (i + 1) * cols));
    const same = J(lines) === J(groups.lines) && groups.buttons.every((b, i) => Math.abs(b.w - before.buttons[0].w) <= 0.5 && Math.abs(b.t - top - step * Math.floor(i / cols)) <= 0.5)
      && top > before.buttons[0].t + shift && groups.bodyHeight >= before.bodyHeight - 1;
    t.check(`${size.label} · Werkbank: Spalten, Breiten und Zeilen wie in Teil 1, Liste mindestens ${before.bodyHeight} px`, same,
      J({ lines: groups.lines, w: groups.buttons.map((b) => b.w), t: groups.buttons.map((b) => b.t), bodyHeight: groups.bodyHeight }));
  }
  metrics.sizes[size.id] = { label: size.label, viewport: [size.width, size.height], touch: size.touch, maximized: size.max, window: win, editor, groups, crate, chest, village };
}

const NAME = `7u-editor-${run.id}`;
const profiles = [];
try {
  // Am Computer: Store lädt und öffnet die App
  {
    const p = await openProfile(NAME, { fresh: true, width: 1280, height: 800, headless: true });
    profiles.push(p);
    p.page.setDefaultTimeout(10000);
    await desktop(p.page);
    await storeInstall(p.page);
    await p.page.waitForSelector(`${WIN} .glim`);
    await sleep(800);
    await sizeRun(p, SIZES[0]);
    logs.push(...p.logs);
    await p.close();
    profiles.length = 0;
  }
  // Dasselbe Profil mit Touch
  {
    const p = await openProfile(NAME, { width: 1180, height: 820, hasTouch: true, headless: true });
    profiles.push(p);
    p.page.setDefaultTimeout(10000);
    await desktop(p.page);
    await storeInstall(p.page);
    await p.page.waitForSelector(`${WIN} .glim`);
    await sleep(800);
    for (const size of SIZES.slice(1)) await sizeRun(p, size);
    logs.push(...p.logs);
  }
} catch (error) {
  metrics.error = portable(error.stack ?? error.message);
  t.check(portable(error.message), false);
  for (const [i, p] of profiles.entries()) await p.page.screenshot({ path: path.join(run.dir, `fehler-${i}.jpg`), type: 'jpeg', quality: 80 }).catch(() => {});
} finally {
  for (const p of profiles) await p.close();
}
t.note(`Bildschirmfotos (${shots.length}): ${shots.join(', ')}`);
const failed = t.done(logs.map(portable));
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), [
  `env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=${BASE} GLIMMER_PLAYWRIGHT=… python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/7u-editor.mjs`,
  `Node ${process.version} · ohne Fenster, stumm · ein Store-Profil · ${WHERE}`,
  ...t.lines, '',
].join('\n'));
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), JSON.stringify(metrics, null, 2) + '\n');
console.log(`Bericht: ${path.relative(process.cwd(), run.dir)}`);
process.exit(failed ? 1 : 0);
