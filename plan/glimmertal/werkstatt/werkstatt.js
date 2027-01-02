// werkstatt.js — Glimmertal: Szenenwerkstatt. Lokale Entwicklungsseite, wird nicht ausgeliefert. Anleitung: ../szene-schreiben.md,
// Vertrag: ../technik.md 17.10.
//
// Zeigt eine Szene mit denselben Modulen wie das Spiel (scene/timeline.js, scene/picture.js, ui/scene.js, stage.js) auf einer Zeitleiste
// zum Spulen, ohne Partie und ohne Regeln. Blenden am Anfang und Ende, Versetzen und Zustimmungen prüft das Szenentor
// (tests/browser/szene.mjs). Der Stand steht in der Adresse: #szene=…&welt=…&sicht=0&format=hoch&abschnitt=3&t=1.2
//
// Prüfhaken: window.werkstatt = { stand(), springe(abschnitt, t), flieg({ eye, yaw, pitch, fovY } oder null), uebernimm(art), meldungen(), fertig,
//            fehler }

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const APP = new URL('../../../assets/js/os/store/apps/glimmer/', import.meta.url);
const TESTS = new URL('../tests/', import.meta.url);
const FORMAT = { computer: [1280, 800], tablet: [1180, 820], hoch: [390, 844], quer: [832, 220], vollquer: [844, 390] };
const SAVES = ['glimmertal-vollversion-1.0', 'lindhain-nach-dem-abspann-0.95', 'lindhain-drei-gaben-inhalt5', 'lindhain-drei-gaben-0.9', 'lindhain-0.7', 'hofprobe-0.5'];
const wert = Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
const haken = window.werkstatt = { fertig: false, fehler: null };

// ---------- Meldungen ----------
const meldungen = [];
function melde(art, text, abschnitt = null, t = 0) {
  meldungen.push({ art, text, abschnitt });
  const b = el('button', { type: 'button', className: art, textContent: text });
  if (abschnitt !== null) b.onclick = () => springe(abschnitt, t);
  $('meldungen').append(el('li', {}, b));
}
const leeren = () => { meldungen.length = 0; $('meldungen').replaceChildren(); };

// ---------- Module laden, Tippfehler in einer Szenendatei mit Dateinamen nennen ----------
const lade = (pfad, basis = APP) => import(new URL(pfad, basis).href);
async function schuldige() {
  const index = new URL('content/scenes/index.js', APP), text = await (await fetch(index, { cache: 'no-store' })).text();
  const files = [...text.matchAll(/^\s*(?:export|import)[^\n]*from\s+'([^']+)'/gm)].map((m) => new URL(m[1], index).href);
  const out = [];
  for (const f of [...files, new URL('szenen/probe.js', TESTS).href]) await import(f).catch((err) => out.push(`${f.split('/').pop()}: ${err.message}`));
  return out;
}
let M;
try {
  const [util, stage, zeit, shots, bild, setting, list, format, szenenflaeche, himmel, uhrwerk, , klang, musik, stimme, stimmen, wesen, leute, wege, hof, stoss, nass, land, bauten] = await Promise.all([
    lade('../../../../core/util.js'), lade('stage.js'), lade('scene/timeline.js'), lade('scene/shots.js'), lade('scene/picture.js'), lade('scene/setting.js'), lade('scene/list.js'),
    lade('scene/format.js'), lade('ui/scene.js'), lade('render/sky.js'), lade('sim/clock.js'), lade('ui/theme.js'), lade('audio/sounds.js'), lade('audio/music.js'), lade('audio/voice.js'),
    lade('content/voices.js'), lade('content/creatures.js'), lade('content/people/index.js'), lade('scene/cast.js'), lade('hof.js'), lade('world/collision.js'), lade('sim/water.js'), lade('world/terrain.js'), lade('content/people/builds.js')]);
  const [welt, probe, sicht] = await Promise.all([lade('szenen/welt.mjs', TESTS), lade('szenen/probe.js', TESTS), lade('szenen/sicht.js', TESTS)]);
  M = { ...util, ...stage, ...zeit, ...shots, ...bild, ...setting, ...list, ...format, ...szenenflaeche, ...himmel, ...uhrwerk, ...klang, ...stimme, ...stimmen, ...wesen, ...leute, ...wege, ...hof, ...stoss, createWater: nass.createWater, sourcesOf: nass.sourcesOf, generatedWater: land.generatedWater, landmarks: bauten.landmarks, ...welt, ...probe, ...sicht, musik };
} catch (err) {
  const dateien = await schuldige().catch(() => []);
  haken.fehler = [err.message, ...dateien].join('\n');
  for (const d of dateien.length ? dateien : [err.message]) melde('fehler', d);
  beobachte();
  throw err;
}

const szenen = M.allScenes(M.PROBE);
let szene = szenen.find((s) => s.id === wert.szene) ?? szenen.find((s) => !s.id.startsWith('probe.')) ?? szenen[0];
let checkpoint = null, w = null, stage = null, ui = null, fertig = null, refs = null, ueber = null;
let lauf = false, abschnitt = 0, t = 0, haelt = 0, zuletzt = null, bild = null;
let flug = null, von = null;                              // freie Kamera { eye, yaw, pitch }, Anfang einer Fahrt
let ton = null;                                           // { sounds, music, voice } erst nach dem Einschalten
let ueberlagert = '';
const taste = new Set();

// ---------- Auswahl ----------
for (const s of szenen) $('szene').append(el('option', { value: s.id, textContent: `${s.id} · ${s.name}` }));
$('welt').append(el('option', { value: 'friedlich', textContent: 'passend zur Szene, friedlich' }), el('option', { value: 'gefahren', textContent: 'passend zur Szene, mit Gefahren' }), el('option', { value: 'gebaut', textContent: 'passend zur Szene, alle Dorfbauten stehen' }),
  ...SAVES.map((s) => el('option', { value: s, textContent: `Musterwelt ${s}` })), el('option', { value: 'datei', textContent: 'eigene Weltdatei …' }));
$('szene').value = szene.id;
$('welt').value = wert.welt && wert.welt !== 'datei' ? wert.welt : 'friedlich';
if (!$('welt').value) $('welt').value = 'friedlich';
$('sicht').value = wert.sicht === '1' ? '1' : '0';
$('format').value = FORMAT[wert.format] ? wert.format : 'computer';
for (const id of ['warten', 'ruhig', 'folge', 'anker', 'wege', 'bahn']) if (wert[id] !== undefined) $(id).checked = wert[id] === '1';
function merke() {
  const h = { szene: szene.id, welt: $('welt').value, sicht: $('sicht').value, format: $('format').value, abschnitt, t: t.toFixed(2) };
  for (const id of ['warten', 'ruhig', 'folge', 'anker', 'wege', 'bahn']) h[id] = $(id).checked ? '1' : '0';
  history.replaceState(null, '', `#${new URLSearchParams(h)}`);
}

// ---------- Welt und Szene ----------
async function weltLaden(datei = null) {
  const art = $('welt').value;
  if (datei) checkpoint = JSON.parse(await datei.text()).world;
  else if (['friedlich', 'gefahren', 'gebaut'].includes(art)) {
    try { checkpoint = M.sceneWorld(szene, { scenes: szenen, peaceful: art !== 'gefahren', builds: art === 'gebaut' }); }
    catch (err) { melde('fehler', `Prüfwelt: ${err.message}`); checkpoint = M.sceneWorld(M.PROBE[0], { scenes: szenen }); }
  } else checkpoint = (await (await fetch(new URL(`fixtures/saves/${art}.glimmertal.world`, TESTS))).json()).world;
  w = M.open(checkpoint, { scenes: szenen });
  stage?.dispose();
  ui?.dispose();
  stage = M.createStage({ root: $('rahmen'), blocks: w.blocks, world: w.world, converge: true, perFrame: 6, dataset: { view: 'werkstatt' } });
  // Wasser fließt wie in der Partie: Quellen der Welt, bis zur Ruhe gerechnet
  const wasser = M.createWater({ world: w.world, blocks: w.blocks, sources: [...M.sourcesOf({ world: w.world, places: w.setting.places, edits: checkpoint.blockEdits }),
    ...M.generatedWater(checkpoint).filter((pos) => w.world.getBlock(...pos) === 'block.water')] });
  wasser.settle();
  for (const c of wasser.step().chunks) stage.setWater(c, wasser.cells(c));
  ui = M.mountScene(stage.el, { onNext: weiter });
  ueber = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  ueber.id = 'ueber';
  stage.el.append(ueber);
  ueberlagert = '';
  flug = null; $('flug').checked = false; document.body.classList.remove('fliegt');
}
const spieler = () => w.ids[Number($('sicht').value)] ?? w.ids[0];
const uhr = () => { const c = M.timeOf(checkpoint.clock.tick, M.dayLengthOf(checkpoint)); return { day: c.day, minute: c.minute % 1440 }; };
function aufloesen() {
  leeren();
  fertig = null;
  refs = M.sceneRefs({ anchors: w.anchors, places: w.setting.places, blocks: w.blocks, scenes: szenen });
  $('namen').textContent = M.allowedNames({ ...refs, anchors: new Set([...refs.anchors].filter((a) => a.startsWith(`${szene.place}/`))) });
  for (const e of M.validateScene(szene, refs)) melde('fehler', `${e.path}: ${e.message}`, /^beats\[(\d+)\]/.exec(e.path) ? Number(/^beats\[(\d+)\]/.exec(e.path)[1]) : null);
  if ($('welt').value === 'friedlich' && !szene.after?.hug && !meldungen.length) { const due = w.scene.due(checkpoint, w.village); if (due !== szene.id) melde('fehler', `after: gilt in der Prüfwelt nicht (fällig: ${due ?? 'nichts'})`); }
  try {
    fertig = M.compileScene(szene, M.sceneEnv({ world: w.world, anchor: w.anchor, raycast: stage.raycast, records: checkpoint.records, actors: checkpoint.actors, actorId: spieler(),
      people: leuteJetzt(), minute: uhr().minute, reduced: $('ruhig').checked }));
    for (const x of fertig.warnings ?? []) melde('fehler', `${x.path}: ${x.message}`, Number(/\[(\d+)\]/.exec(x.path)?.[1] ?? 0));
  } catch (err) { melde('fehler', err.message); }
  if (!meldungen.length) melde('gut', 'Format, Anker und Laufwege in Ordnung');
  $('bezug').replaceChildren(el('option', { value: '', textContent: 'nächster Anker' }), ...Object.keys(szene.cast ?? {}).map((id) => el('option', { value: `figur:${id}`, textContent: `Figur ${id}` })),
    ...w.anchors.filter((a) => a.placeId === szene.place).map((a) => el('option', { value: `anker:${a.placeId}/${a.id}`, textContent: `Anker ${a.id}` })));
  bahnen.clear();
  zeichneSpuren();
  if (fertig) springe(Math.min(abschnitt, fertig.beats.length - 1), t);
}
const leuteJetzt = () => w.village?.peopleAt(checkpoint.clock.tick, checkpoint.records) ?? [];

// ---------- Zeit ----------
const gueltig = (i, schritt = 1) => { while (fertig.beats[i]?.off) i += schritt; return fertig.beats[i] ? i : -1; };
function springe(i, zeit = 0) {
  if (!fertig) return;
  let g = gueltig(i); if (g < 0) g = gueltig(i, -1);
  abschnitt = Math.max(0, g);
  t = Math.max(0, Math.min(fertig.beats[abschnitt].dur, zeit));
  haelt = 0;
  ton?.voice.stop();
  merke();
}
function lies() { return M.readTime(fertig.beats[abschnitt].text?.text ?? ''); }
function naechster() {
  const g = gueltig(abschnitt + 1);
  if (g < 0) { lauf = false; $('start').textContent = 'Abspielen'; return false; }
  abschnitt = g; t = 0; haelt = 0;
  klaenge(-1, 0);
  const b = fertig.beats[g];
  if (ton && b.text?.voiced) ton.voice.say(b.text.text, M.voiceOf(b.text.who), { key: `${szene.id}|${g}|${performance.now()}` });
  return true;
}
function weiter() { if (!fertig) return; const b = fertig.beats[abschnitt]; if (lauf && t < b.dur) { t = b.dur; ton?.voice.stop(); } else naechster(); }
function klaenge(a, b) {
  if (!ton || !bild) return;
  for (const e of fertig.beats[abschnitt].events) if (e.t > a && e.t <= b) {
    const p = e.pos ? e.pos.map((v) => v + 0.5) : e.at === undefined ? null : fertig.lookPoint(e.at, (id) => bild.figures.find((f) => f.id === id).pos);
    ton.sounds.play(e.name, p ? { gain: e.gain, pos: p } : { gain: e.gain });
  }
}
function spiele(an) {
  if (!fertig) return;
  lauf = an;
  if (an && t >= fertig.beats[abschnitt].dur - 0.01 && gueltig(abschnitt + 1) < 0) { abschnitt = gueltig(0); t = 0; }
  $('start').textContent = an ? 'Anhalten' : 'Abspielen';
  const b = fertig.beats[abschnitt];
  if (an && ton && b.text?.voiced && t < b.text.plan.dur) ton.voice.say(b.text.text, M.voiceOf(b.text.who), { from: t, key: `${performance.now()}` });
  if (!an) ton?.voice.stop();
  merke();
}

// ---------- Zeitleiste ----------
let mass = 34, starts = [];
function zeichneSpuren() {
  const box = $('spuren');
  box.replaceChildren();
  if (!fertig) return;
  const LINKS = 90;
  let sum = 0;
  starts = fertig.beats.map((b) => { const s = sum; if (!b.off) sum += Math.max(0.3, b.dur); return s; });
  box.style.width = `${LINKS + sum * mass + 60}px`;
  const spur = (name) => { const d = el('div', { className: 'spur' }, el('b', { textContent: name, title: name })); box.append(d); return d; };
  const teil = (d, i, von2, dauer, text, klasse = '') => {
    const s = el('span', { textContent: text, title: `${text} · Abschnitt ${i} · ${von2.toFixed(1)} s${dauer ? ` · ${dauer.toFixed(1)} s lang` : ''}`, className: dauer ? klasse : `punkt ${klasse}` });
    s.style.left = `${LINKS + (starts[i] + von2) * mass}px`;
    if (dauer) s.style.width = `${Math.max(3, dauer * mass - 1)}px`;
    s.onpointerdown = (e) => { e.stopPropagation(); springe(i, von2 + 0.001); };
    d.append(s);
  };
  const an = fertig.beats.filter((b) => !b.off);
  const a = spur('Abschnitt'), k = spur('Kamera');
  for (const b of an) {
    teil(a, b.index, 0, Math.max(0.3, b.dur), `${b.index}${b.choice ? ' Entscheidung' : b.stop ? ' Tippen' : ''}`, b.stop ? 'stop' : '');
    for (const s of b.shots) teil(k, b.index, s.begin, s.span, s.kept ? `… ${s.shot.shot}` : `${s.shot.shot}${s.shot.on ? ` ${s.shot.on}` : ''}`);
  }
  for (const id of Object.keys(szene.cast)) {
    const d = spur(id);
    for (const b of an) { const tr = b.tracks[id];
      for (const m of tr.moves) teil(d, b.index, m.t0, m.time, 'geht');
      for (const s of tr.shows) teil(d, b.index, s.t, 0, 'erscheint');
      for (const h of tr.hides) teil(d, b.index, h, 0, 'verschwindet');
      for (const g of tr.gestures) teil(d, b.index, g.t0, g.kind ? Math.min(b.dur - g.t0, g.life ?? b.dur) : 0, g.kind ?? 'Geste endet');
      if (!tr.moves.length && !tr.gestures.length) for (const f of tr.faces) teil(d, b.index, f.t0, f.time, 'dreht');
    }
  }
  const te = spur('Text'), kl = spur('Klang'), mu = spur('Musik'), bi = spur('Bild');
  let stueck = null;
  for (const b of an) {
    if (b.text) teil(te, b.index, 0, b.text.plan.dur, `${b.text.name ? `${b.text.name}: ` : ''}${b.text.text}`);
    b.events.filter((e) => e.name !== 'step').forEach((e, i, l) => teil(kl, b.index, e.t, 0, e.name, l[i - 1]?.name === e.name ? 'still' : ''));
    if (b.music !== stueck) { stueck = b.music; teil(mu, b.index, 0, 0, stueck); }
    for (const [id, g] of Object.entries(b.builds)) teil(bi, b.index, g.t0, g.time, `baut ${id}`);
    for (const [id, p] of Object.entries(b.props)) teil(bi, b.index, p?.motion?.t0 ?? p?.from ?? 0, p?.motion?.time ?? 0, p ? id : `${id} weg`);
    if (b.fade) teil(bi, b.index, b.fade.t0, b.fade.time, `Blende ${b.fade.to}`);
    if (b.title) teil(bi, b.index, b.title.t0, b.title.time, b.title.text);
  }
  for (const b of an) { const g = el('div', { className: 'grenze' }); g.style.left = `${LINKS + starts[b.index] * mass}px`; box.append(g); }
  box.append(el('div', { id: 'nadel' }));
}
function spule(e) {
  if (!fertig) return;
  const x = (e.clientX - $('spuren').getBoundingClientRect().left - 90) / mass;
  if (x < -0.1) return;
  let i = 0;
  fertig.beats.forEach((b, k) => { if (!b.off && starts[k] <= x) i = k; });
  springe(i, x - starts[i]);
}

// ---------- Einblendungen ----------
const bahnen = new Map();
function kamerabahn(aspect) {
  const key = `${aspect.toFixed(2)}`;
  if (!bahnen.has(key)) bahnen.set(key, fertig.beats.filter((b) => !b.off).flatMap((b) => b.shots.filter((s) => !s.kept).map((s) => ({
    beat: b.index, name: s.shot.shot, points: Array.from({ length: 13 }, (_, i) => M.sceneAt(fertig, b.index, Math.min(b.dur, s.begin + 0.001 + (s.span * i) / 12.2), { aspect }).camera.eye) }))));
  return bahnen.get(key);
}
function zeichneUeber(cam, aspect) {
  const W = stage.el.clientWidth, H = stage.el.clientHeight, teile = [];
  const p = (q) => { const f = M.inFrame(cam, aspect, q); return f.depth > 0.15 ? [((f.x + 1) / 2) * W, ((1 - f.y) / 2) * H] : null; };
  const linie = (pts, farbe, dick = 3) => { for (let i = 1; i < pts.length; i++) { const a = p(pts[i - 1]), b = p(pts[i]); if (a && b) teile.push(`<path d="M${a.map((v) => v.toFixed(1)).join(' ')}L${b.map((v) => v.toFixed(1)).join(' ')}" stroke="${farbe}" stroke-width="${dick}"/>`); } };
  const marke = (q, text, farbe) => { const a = p(q); if (a) teile.push(`<circle cx="${a[0].toFixed(1)}" cy="${a[1].toFixed(1)}" r="4" fill="${farbe}"/><text x="${(a[0] + 7).toFixed(1)}" y="${(a[1] + 4).toFixed(1)}">${text}</text>`); };
  if ($('anker').checked) for (const a of w.anchors) { const q = [a.pos[0] + 0.5, a.pos[1] + 0.1, a.pos[2] + 0.5]; if (Math.hypot(...q.map((v, i) => v - cam.eye[i])) < 70) marke(q, a.placeId === szene.place ? a.id : `${a.placeId}/${a.id}`, '#ffda86'); }
  if ($('wege').checked && fertig) for (const b of fertig.beats) if (!b.off) for (const tr of Object.values(b.tracks)) for (const m of tr.moves) { linie(m.path.points.map((q) => [q[0], q[1] + 0.1, q[2]]), b.index === abschnitt ? '#7fe0ff' : '#4d8ba0'); marke(m.path.points.at(-1), `${tr.id} · ${b.index}`, '#7fe0ff'); }
  if ($('bahn').checked && flug && fertig) for (const s of kamerabahn(aspect)) { const an = s.beat === abschnitt; linie(s.points, an ? '#ff9a62' : '#a8663f', an ? 4 : 2); marke(s.points[0], `${s.beat} ${s.name}`, '#ff9a62'); }
  ueber.innerHTML = teile.join('');
  ueber.querySelectorAll('path').forEach((n) => n.setAttribute('fill', 'none'));
}

// ---------- Freier Flug und Kamera übernehmen ----------
const kamera = () => flug ?? (bild ? { eye: bild.camera.eye, yaw: bild.camera.yaw, pitch: bild.camera.pitch } : null);
const vorn = ({ yaw, pitch }) => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
function fliege(an) {
  $('flug').checked = an;
  document.body.classList.toggle('fliegt', an);
  flug = an && kamera() ? { ...kamera(), eye: [...kamera().eye], fovY: 0.95 } : null;
  if (an && lauf) spiele(false);
}
/** Stelle p als Text, relativ zum gewählten Bezug. */
function stelle(p, bezug, runde = 10) {
  const o = p.map((v, i) => Math.round((v - bezug.pos[i]) * runde) / runde).map((v) => (v === 0 ? 0 : v));
  return o.every((v) => v === 0) ? `'${bezug.name}'` : `['${bezug.name}', [${o.join(', ')}]]`;
}
function bezugFuer(p) {
  const wahl = $('bezug').value, name = (a) => (a.placeId === szene.place ? a.id : `${a.placeId}/${a.id}`);
  const vonAnker = (a) => ({ name: name(a), pos: [a.pos[0] + 0.5, a.pos[1], a.pos[2] + 0.5] });
  if (wahl.startsWith('figur:') && bild) { const id = wahl.slice(6); return { name: id, pos: bild.figures.find((f) => f.id === id).pos }; }
  if (wahl.startsWith('anker:')) return vonAnker(w.anchors.find((a) => `${a.placeId}/${a.id}` === wahl.slice(6)));
  const d = (a) => Math.hypot(...a.pos.map((v, i) => v - p[i])), sort = (l) => [...l].sort((a, b) => d(a) - d(b))[0];
  const eigen = sort(w.anchors.filter((a) => a.placeId === szene.place)), alle = sort(w.anchors);
  return vonAnker(eigen && d(eigen) < 40 ? eigen : alle);
}
function uebernimm(art) {
  const c = kamera();
  if (!c) return '';
  const dir = vorn(c), hit = stage.raycast(c.eye, dir, 32), ziel = c.eye.map((v, i) => v + dir[i] * (hit ? hit.distance : 8)), b = bezugFuer(ziel);
  const blick = stelle(ziel, b, hit && hit.distance < 6 ? 100 : 10);      // nahe Ziele genauer, sonst dreht sich das Bild sichtbar
  let text;
  if (art === 'boden') {
    if (!hit?.adjacent) { text = '// kein Boden unter der Bildmitte'; } else { const q = [hit.adjacent[0] + 0.5, hit.adjacent[1], hit.adjacent[2] + 0.5]; text = `at: ${stelle(q, bezugFuer(q))}`; }
  } else if (art === 'von') { von = stelle(c.eye, b); text = `from: ${von}`; }
  else if (art === 'bis') text = `camera: { shot: 'fahrt', from: ${von ?? stelle(c.eye, b)}, to: ${stelle(c.eye, b)}, look: ${blick}, time: 4 }`;
  else text = `camera: { shot: 'fest', at: ${stelle(c.eye, b)}, look: ${blick} }`;
  $('zeile').value = text;
  navigator.clipboard?.writeText(text).catch(() => {});
  return text;
}
let zug = null;
$('schau').addEventListener('pointerdown', (e) => { if (!flug) return; zug = [e.clientX, e.clientY]; $('schau').setPointerCapture(e.pointerId); e.preventDefault(); e.stopPropagation(); }, true);
$('schau').addEventListener('pointermove', (e) => { if (!zug || !flug) return; flug.yaw -= (e.clientX - zug[0]) * 0.004; flug.pitch = Math.max(-1.5, Math.min(1.5, flug.pitch - (e.clientY - zug[1]) * 0.004)); zug = [e.clientX, e.clientY]; });
for (const n of ['pointerup', 'pointercancel']) $('schau').addEventListener(n, () => { zug = null; });
$('schau').addEventListener('click', (e) => { if (flug) { e.stopPropagation(); e.preventDefault(); } }, true);
// Alle Tasten gehören der Werkstatt, nicht der Szenenfläche
const feld = (n) => ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON', 'SUMMARY'].includes(n?.tagName);
window.addEventListener('keydown', (e) => {
  e.stopImmediatePropagation();
  if (e.metaKey || e.ctrlKey || e.altKey || (feld(e.target) && !(flug && !['SELECT', 'TEXTAREA'].includes(e.target.tagName)))) return;
  const c = e.code;
  if (c === 'KeyF') fliege(!flug); else if (c === 'KeyK') uebernimm('fest'); else if (c === 'KeyB') uebernimm('boden');
  else if (flug && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyC', 'Space', 'ShiftLeft', 'ShiftRight'].includes(c)) taste.add(c);
  else if (c === 'Space') spiele(!lauf);
  else if (c === 'ArrowLeft' || c === 'ArrowRight') { spiele(false); springe(abschnitt, t + (c === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : 0.1)); }
  else if (c === 'Tab') return; else return;
  e.preventDefault();
}, true);
window.addEventListener('keyup', (e) => taste.delete(e.code), true);
window.addEventListener('blur', () => taste.clear());

// ---------- Ton ----------
function tonAn(an) {
  if (!an) { ton?.voice.dispose(); ton?.sounds.dispose(); ton?.music.dispose(); ton = null; return; }
  const ac = new AudioContext(), context = () => ac;
  ton = { sounds: M.createSounds({ context }), music: M.musik.createMusic({ context }), voice: M.createVoice({ context }), stueck: '' };
  for (const x of [ton.sounds, ton.music, ton.voice]) x.resume();
}

// ---------- Bild ----------
function passeEin() {
  const [W, H] = FORMAT[$('format').value], r = $('schau').getBoundingClientRect(), k = Math.min((r.width - 16) / W, (r.height - 16) / H, 1.4), f = $('rahmen');
  Object.assign(f.style, { width: `${W}px`, height: `${H}px`, transform: `scale(${k}) translate(-50%, -50%)` });
}
function frame(jetzt) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (jetzt - (zuletzt ?? jetzt)) / 1000);
  zuletzt = jetzt;
  if (!stage || !w) return;
  try { male(dt, jetzt); } catch (err) { if (haken.fehler !== err.message) { haken.fehler = err.message; melde('fehler', err.message, abschnitt); console.error(err); } spiele(false); }
}
function male(dt, jetzt) {
  const [W, H] = FORMAT[$('format').value], platz = M.roomOf({ width: W, height: H }, !!fertig?.beats[abschnitt]?.choice), aspect = platz.aspect;
  if (lauf && fertig) {
    const b = fertig.beats[abschnitt], vor = t;
    if (t < b.dur) { t = Math.min(b.dur, t + dt); klaenge(vor, t); }
    else if (b.stop && $('warten').checked) haelt = 0;
    else { haelt += dt; if (haelt >= (b.stop ? lies() : 0)) naechster(); }
  }
  if (flug) {
    const v = (taste.has('ShiftLeft') || taste.has('ShiftRight') ? 26 : 8) * dt, f = vorn(flug), r = [Math.cos(flug.yaw), 0, -Math.sin(flug.yaw)];
    const geh = (d, k) => { for (let i = 0; i < 3; i++) flug.eye[i] += d[i] * k; };
    if (taste.has('KeyW')) geh(f, v); if (taste.has('KeyS')) geh(f, -v); if (taste.has('KeyD')) geh(r, v); if (taste.has('KeyA')) geh(r, -v);
    if (taste.has('Space')) geh([0, 1, 0], v); if (taste.has('KeyC')) geh([0, 1, 0], -v);
  }
  bild = fertig ? M.sceneAt(fertig, abschnitt, t, { aspect }) : null;
  if (bild && (bild.text || bild.choice)) bild.camera = { ...bild.camera, shift: platz.shift };                // Handy quer: Motiv neben den Text
  const ich = checkpoint.actors[spieler()], cam = flug ?? bild?.camera ?? null, people = leuteJetzt(), { day, minute } = uhr();
  const view = stage.look({ pos: ich.pos, yaw: ich.yaw ?? 0, pitch: 0 }, dt, cam ? () => cam : null);
  const date = M.dateOf({ day, seed: checkpoint.seed });
  const image = { actors: [], marks: [], sky: M.skyAt(bild?.sky ? bild.sky.minute : minute), lights: [], time: jetzt / 1000, props: M.propsOf({ records: checkpoint.records, today: day, weather: date.weather }),
    weather: { kind: date.weather, strength: date.weather === 'sun' ? 0 : 1 }, season: (bild && szene.season) || date.season };
  image.props.push(...M.landmarks({ records: checkpoint.records, anchor: w.anchor, getBlock: w.world.getBlock, minute, weather: date.weather }));   // wie in der Partie: Glocke, Tafel, das Bild der beiden
  if (bild) {
    const key = bild.blocks.map((g) => `${g.id}:${g.n}:${g.from}:${g.to}`).join('|');
    if (key !== ueberlagert) { ueberlagert = key; stage.overlay(M.blockOverlay(bild)); }
    const glowOf = (id) => w.blocks.list[w.blocks.index[id]]?.light || M.CARRY_LIGHT[id] || 0;
    const p = M.picture({ state: bild, scene: szene, actorId: spieler(), actors: checkpoint.actors, records: checkpoint.records, people, guardians: [], glowOf });
    Object.assign(image, { actors: p.actors, marks: p.marks, lights: p.lights, props: [...image.props.filter((x) => !p.hides(x.kind, x.id)), ...p.props] });
    if (bild.weather) image.weather = bild.weather;
  }
  stage.draw(image);
  zeichneUeber(view, W / H);
  // Textfeld, Balken, Blende
  if (bild) {
    const b = fertig.beats[abschnitt], who = bild.text?.who, eig = who && M.figureOf(who, { actors: checkpoint.actors, actorId: spieler() });
    const gesicht = !who || bild.text.unseen ? {} : M.GUARDIANS[who] ? { guardian: M.GUARDIANS[who] } : { look: eig ? checkpoint.records.look?.[eig] : M.personDef(who)?.look };
    ui.set({ side: platz.side, asks: !!b.choice, bars: szene.bars !== false, black: bild.fade.black, white: bild.fade.white, quiet: szene.agree === false, title: bild.title, text: bild.text && { ...bild.text, ...gesicht },
      next: szene.agree === false || !b.stop || b.choice ? null : 'weiter', choice: b.choice && bild.text?.done !== false ? { options: Object.entries(b.choice.options).map(([id, label]) => ({ id, label, mine: false, theirs: false })), note: '' } : null,
      skip: szene.agree === false ? null : { mine: false, theirs: false }, other: 'Bo' });
  } else ui.set(null);
  if (ton) {
    ton.sounds.setListener(view.eye, view.yaw);
    const m = bild?.music === 'ort' ? M.musik.sceneOf({ placeId: szene.place, festival: false, cave: false, credits: false }) : bild?.music ?? null;
    if (m !== ton.stueck) { ton.stueck = m; ton.music.setScene(!m || m === 'still' ? null : { place: m, season: szene.season ?? date.season, weather: bild.weather?.kind ?? 'sun', night: false }); }
    ton.music.duck(lauf && bild?.text && !bild.text.done ? 0.35 : 1);
  }
  const nadel = $('nadel');
  if (nadel && fertig) {
    const x = 90 + (starts[abschnitt] + t) * mass, z = $('zeit');
    nadel.style.left = `${x}px`;
    if (lauf && (x > z.scrollLeft + z.clientWidth - 40 || x < z.scrollLeft + 90)) z.scrollLeft = x - 120;
  }
  if (fertig) $('stand').textContent = `Abschnitt ${abschnitt} von ${fertig.beats.length - 1} · ${t.toFixed(1)} / ${fertig.beats[abschnitt].dur.toFixed(1)} s · gesamt ${(starts[abschnitt] + t).toFixed(1)} s`;
}

// ---------- Dateien neu laden ----------
const eigene = () => [...new Set(performance.getEntriesByType('resource').map((r) => r.name).filter((n) => n.startsWith(location.origin) && /\.m?js(\?|$)/.test(n)))];
async function neuLaden() {
  await Promise.all(eigene().map((u) => fetch(u, { cache: 'reload' }).catch(() => null)));
  if (szene) merke();
  location.reload();
}
/** Sieht alle anderthalb Sekunden nach, ob sich eine Szenendatei geändert hat. */
async function beobachte() {
  const alt = new Map(), meine = () => eigene().filter((n) => /\/content\/scenes\/|\/szenen\/probe\.js/.test(n));
  await Promise.all(meine().map(async (u) => alt.set(u, await fetch(u, { cache: 'force-cache' }).then((r) => r.text()).catch(() => null))));      // der geladene Stand
  setInterval(async () => {
    if (!$('folge').checked || document.hidden) return;
    for (const u of meine()) {
      const text = await fetch(u, { cache: 'no-store' }).then((r) => (r.ok ? r.text() : null)).catch(() => null);
      if (text === null) continue;
      if (alt.has(u) && alt.get(u) !== text) { neuLaden(); return; }
      alt.set(u, text);
    }
  }, 1500);
}

// ---------- Bedienung ----------
$('szene').onchange = async () => { szene = szenen.find((s) => s.id === $('szene').value); abschnitt = 0; t = 0; spiele(false); if (['friedlich', 'gefahren', 'gebaut'].includes($('welt').value)) await weltLaden(); aufloesen(); };
$('welt').onchange = async () => { spiele(false); if ($('welt').value === 'datei') { $('datei').click(); return; } await weltLaden(); aufloesen(); };
$('datei').onchange = async () => { const [d] = $('datei').files; if (!d) return; try { await weltLaden(d); aufloesen(); } catch (err) { melde('fehler', `Weltdatei: ${err.message}`); } };
$('sicht').onchange = $('ruhig').onchange = () => aufloesen();
$('format').onchange = () => { passeEin(); merke(); };
for (const id of ['warten', 'folge', 'anker', 'wege', 'bahn']) $(id).onchange = merke;
$('flug').onchange = (e) => fliege(e.target.checked);
$('ton').onchange = (e) => tonAn(e.target.checked);
$('neu').onclick = neuLaden;
$('k-fest').onclick = () => uebernimm('fest'); $('k-von').onclick = () => uebernimm('von'); $('k-bis').onclick = () => uebernimm('bis'); $('k-boden').onclick = () => uebernimm('boden');
$('start').onclick = () => spiele(!lauf);
$('zurueck').onclick = () => { const g = t > 0.4 ? abschnitt : gueltig(abschnitt - 1, -1); springe(g < 0 ? 0 : g); };
$('vor').onclick = () => { const g = gueltig(abschnitt + 1); if (g >= 0) springe(g); };
$('mass').oninput = () => { mass = Number($('mass').value); zeichneSpuren(); };
$('zeit').addEventListener('pointerdown', (e) => { if (e.target.closest('b')) return; spiele(false); spule(e); $('zeit').onpointermove = spule; });
window.addEventListener('pointerup', () => { $('zeit').onpointermove = null; });
$('pruefen').onclick = () => {
  if (!fertig) return;
  const list = M.bildHinweise(fertig);
  for (const h of list) melde('hinweis', `Abschnitt ${h.beat} · ${h.format}: ${h.text}`, h.beat, fertig.beats[h.beat].dur * h.k);
  if (!list.length) melde('gut', 'Bild in allen vier Formaten ohne Hinweis');
};
new ResizeObserver(passeEin).observe($('schau'));

passeEin();
abschnitt = Number(wert.abschnitt) || 0; t = Number(wert.t) || 0;
try { await weltLaden(); } catch (err) { melde('fehler', `Welt: ${err.message}`); $('welt').value = 'friedlich'; await weltLaden(); }
aufloesen();
requestAnimationFrame(frame);
beobachte();
Object.assign(haken, {
  springe, uebernimm, flieg: (kamera) => { flug = kamera; }, meldungen: () => meldungen.map((m) => ({ ...m })),
  stand: () => ({ szene: szene.id, abschnitt, t, lauf, flug: flug && { ...flug }, abschnitte: fertig?.beats.length ?? 0, dauern: fertig?.beats.map((b) => (b.off ? null : b.dur)) ?? [], kamera: bild?.camera ?? null, format: $('format').value, geladen: bild ? stage.ready((flug ?? bild.camera).eye, 2) && stage.ready(bild.camera.target, 1) : false, ton: !!ton }),
  fertig: true,
});
