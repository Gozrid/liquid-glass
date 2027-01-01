// format.js — Glimmertal: Format der Szenen (Cutscenes), Vorlagen auflösen und Szenen prüfen. Vertrag: technik.md 17.
//
// Rein: keine Importe, kein DOM. Eine Szene ist ein Datenobjekt (content/scenes/<datei>.js). Alle Felder stehen in technik.md 17.2,
// ein Beispiel zum Kopieren in plan/glimmertal/szene-schreiben.md.
//
// expandScene(def) → [Szene…]          Vorlage auflösen: je Eintrag aus def.instances eine Szene, `$name` durch values ersetzt
// sceneList(defs)  → [Szene…]          alle Dateien auflösen, nach order und id sortiert, Kennungen eindeutig (sonst Fehler)
// validateScene(szene, refs) → [{ path, code, message }…]     leer: in Ordnung. Prüft alles und nennt jede Stelle mit Grund
//   refs = { anchors: Set('ort/anker'), places: Set, people: Set, builds: Set, guardians: Set, gestures: Set, poses: Set (nur Wächter), sounds: Set,
//            music: Set, blocks: Set, items: Set, props: Set, particles: Set, chapters: { [id]: Set(Schritte) }, scenes: Set, choices: Set('person/antwort') }
//   Fehlt eine Liste in refs, entfällt die zugehörige Prüfung.
// castKind(id, refs?)                  'ich' | 'spiel' | 'waechter' | 'person'
// isStop(beat, szene)                  true: der Abschnitt wartet auf Zustimmung (Text oder Entscheidung)
// whenHolds(when, records)             gilt die Bedingung { peaceful?, done?, open?, chosen?, unchosen? } im Spielstand?
//                                      chosen, unchosen: Wahl in einer Nebengeschichte, 'jorin/hof' (sideStory.jorin.choice)
// wrongReply(choice, antwort)          Satz zu einer gemeinsamen falschen Antwort: choice.wrong als Text gilt für alle, als { antwort: Satz } je
//                                      Antwort; sonst eine Vorgabe
// nextBeat(szene, i, records)          erster Abschnitt ab i, dessen Bedingung gilt; beats.length: Ende

export const PLAYERS = Object.freeze(['ich', 'du', 'eins', 'zwei']);
export const TEXT_MAX = 140;           // vier Zeilen auf dem Handy im Hochformat
export const NAME_MAX = 40;
export const EASES = Object.freeze(['gleich', 'an', 'aus', 'sanft']);
export const SHOTS = Object.freeze({
  fest: ['at', 'look'],
  fahrt: ['from', 'to', 'via', 'look', 'lookTo', 'ease'],
  folgen: ['on', 'offset', 'look'],
  umkreisen: ['around', 'angle', 'von', 'distance', 'height', 'ease', 'look'],
  nah: ['on', 'side', 'distance', 'height'],
  schulter: ['from', 'on', 'side'],
  alle: ['on', 'side', 'distance', 'height'],
});
const SHOT_COMMON = ['shot', 'time', 'zoom', 'shake', 'blend', 'free'];
const SCENE_FIELDS = ['id', 'name', 'place', 'after', 'order', 'when', 'agree', 'bars', 'start', 'end', 'repeat', 'alone', 'swap', 'wide', 'cast', 'sky', 'weather',
  'season', 'music', 'blocks', 'props', 'beats'];
const BEAT_FIELDS = ['when', 'time', 'camera', 'say', 'as', 'text', 'move', 'show', 'hide', 'face', 'gesture', 'hold', 'sound', 'music', 'sky', 'weather',
  'fade', 'title', 'build', 'props', 'light', 'thread', 'beacon', 'particles', 'choice'];
const AFTER = ['chapter', 'step', 'world', 'region', 'scene', 'festival', 'side', 'build', 'hug'];
const WEATHERS = ['sun', 'rain', 'storm', 'snow', 'fog'];
const FADES = ['zu', 'auf', 'weiss'];
const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const BUILD_ORDERS = Object.freeze(['liste', 'zurueck', 'unten', 'oben', 'mitte', 'zugleich']);

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isVec = (v) => Array.isArray(v) && v.length === 3 && v.every(isNum);
const ID = /^[a-z0-9][a-z0-9_.-]{0,63}$/;
const listOf = (v) => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);

// ---------- Vorlagen ----------
const VALUE = /\$([a-z][a-zA-Z0-9]*)/g;
/** Ersetzt $name: eine Zeichenkette, die nur aus $name besteht, wird zum Wert selbst (auch Liste oder Objekt). */
function fill(node, values, path) {
  if (typeof node === 'string') {
    if (!node.includes('$')) return node;
    const whole = /^\$([a-z][a-zA-Z0-9]*)$/.exec(node);
    const get = (name) => { if (!Object.hasOwn(values, name)) throw new Error(`Szene ${path}: Wert $${name} fehlt`); return values[name]; };
    return whole ? get(whole[1]) : node.replace(VALUE, (_, name) => String(get(name)));
  }
  if (Array.isArray(node)) return node.map((v, i) => fill(v, values, `${path}[${i}]`));
  if (isObj(node)) return Object.fromEntries(Object.entries(node).map(([k, v]) => [fill(k, values, path), fill(v, values, `${path}.${k}`)]));
  return node;
}

export function expandScene(def) {
  if (!isObj(def)) throw new Error('Szene muss ein Objekt sein');
  const { instances, values = {}, ...rest } = def;
  if (instances === undefined) return [fill(rest, values, String(rest.id))];
  if (!Array.isArray(instances) || !instances.length) throw new Error(`Szene ${rest.id}: instances muss eine Liste sein`);
  return instances.map(({ values: own = {}, ...over }) => fill({ ...rest, ...over }, { ...values, ...own }, String(over.id ?? rest.id)));
}

export function sceneList(defs) {
  const out = defs.flatMap(expandScene);
  const seen = new Set();
  for (const s of out) {
    if (seen.has(s.id)) throw new Error(`Szene ${s.id} gibt es doppelt`);
    seen.add(s.id);
  }
  return out.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.id < b.id ? -1 : 1));
}

// ---------- Ablauf ----------
export const castKind = (id, refs = null) => (id === 'ich' || id === 'du' ? 'ich' : id === 'eins' || id === 'zwei' ? 'spiel' : refs?.guardians?.has?.(id) || /waechter/.test(id) ? 'waechter' : 'person');
export const isStop = (beat, scene) => !!beat && scene?.agree !== false && (typeof beat.text === 'string' || !!beat.choice);

const stepDone = (records, ref) => { const [chapter, step] = String(ref).split('/'); return !!records?.story?.[chapter]?.done?.includes(step); };
const chose = (records, ref) => { const [person, choice] = String(ref).split('/'); return records?.sideStory?.[person]?.choice === choice; };
export function whenHolds(when, records) {
  if (!when) return true;
  if (when.peaceful !== undefined && (records?.storySettings?.main?.peaceful === true) !== when.peaceful) return false;
  if (when.done !== undefined && !listOf(when.done).every((ref) => stepDone(records, ref))) return false;
  if (when.open !== undefined && listOf(when.open).some((ref) => stepDone(records, ref))) return false;
  if (when.chosen !== undefined && !listOf(when.chosen).every((ref) => chose(records, ref))) return false;
  if (when.unchosen !== undefined && listOf(when.unchosen).some((ref) => chose(records, ref))) return false;
  return true;
}
/** Beantwortet: richtig gewählt, die Handlung danach (G10) steht vielleicht noch aus, oder der Schritt ist schon erledigt (Wiedersehen). */
const answered = (records, { chapter, step }) => stepDone(records, `${chapter}/${step}`) || (records?.story?.[chapter]?.step === step && !!records.story[chapter].encounter?.calm);
/** Eine beantwortete Entscheidung entfällt samt ihrem Abschnitt. */
export const beatHolds = (beat, records) => whenHolds(beat.when, records) && !(beat.choice && answered(records, beat.choice));
const WRONG = 'Das war es nicht. Überlegt noch einmal gemeinsam.';
export const wrongReply = ({ wrong }, answer) => (typeof wrong === 'string' ? wrong : isObj(wrong) && Object.hasOwn(wrong, answer) ? wrong[answer] : WRONG);
export function nextBeat(scene, from, records) {
  let i = from;
  while (i < scene.beats.length && !beatHolds(scene.beats[i], records)) i += 1;
  return i;
}

// ---------- Prüfung ----------
export function validateScene(scene, refs = {}) {
  const out = [];
  const bad = (path, code, message) => { out.push({ path, code, message }); };
  if (!isObj(scene)) return [{ path: '', code: 'not_object', message: 'Szene muss ein Objekt sein' }];
  const known = (set, value) => !set || set.has(value);
  const fields = (node, allowed, path) => {
    for (const key of Object.keys(node)) if (!allowed.includes(key)) bad(path ? `${path}.${key}` : key, 'unknown_field', `Feld „${key}“ gibt es hier nicht (erlaubt: ${allowed.join(', ')})`);
  };
  const seconds = (v, path, { min = 0, max = 60 } = {}) => { if (v !== undefined && !(isNum(v) && v >= min && v <= max)) bad(path, 'bad_time', `Sekunden von ${min} bis ${max}`); };
  const number = (v, path, min, max) => { if (v !== undefined && !(isNum(v) && v >= min && v <= max)) bad(path, 'bad_number', `Zahl von ${min} bis ${max}`); };
  const ease = (v, path) => { if (v !== undefined && !EASES.includes(v)) bad(path, 'bad_ease', `Übergang ist einer von ${EASES.join(', ')}`); };
  const name = (v, path) => { if (typeof v !== 'string' || !v.trim() || v.length > NAME_MAX) bad(path, 'bad_name', `1 bis ${NAME_MAX} Zeichen`); };

  fields(scene, SCENE_FIELDS, '');
  if (typeof scene.id !== 'string' || !ID.test(scene.id)) bad('id', 'bad_id', 'Kennung fehlt oder ist ungültig (klein, Ziffern, . _ -)');
  name(scene.name, 'name');
  if (typeof scene.place !== 'string' || !known(refs.places, scene.place)) bad('place', 'unknown_place', `Ort „${scene.place}“ gibt es nicht`);
  const cast = isObj(scene.cast) ? scene.cast : {};
  if (!isObj(scene.cast)) bad('cast', 'bad_cast', 'cast nennt die Beteiligten, zum Beispiel { ich: { at: \'spawn.1\' } }');
  const inCast = (id) => Object.hasOwn(cast, id);
  const defined = new Set(Object.keys(isObj(scene.props) ? scene.props : {}));      // schon eingeführte Gegenstände

  const anchorOk = (ref) => { const full = ref.includes('/') ? ref : `${scene.place}/${ref}`; return known(refs.anchors, full); };
  /** Stelle: 'anker' | 'ort/anker' | Person | [Stelle, [x,y,z]] | [Person, Person…] */
  function spot(v, path, { figures = true } = {}) {
    if (typeof v === 'string') {
      if (inCast(v)) { if (!figures) bad(path, 'bad_spot', 'hier steht ein Anker, keine Person'); return; }
      if (!anchorOk(v)) bad(path, PLAYERS.includes(v) || refs.people?.has(v) || refs.guardians?.has(v) ? 'not_in_cast' : 'unknown_anchor',
        PLAYERS.includes(v) || refs.people?.has(v) || refs.guardians?.has(v) ? `„${v}“ steht nicht in cast` : `Anker „${v}“ gibt es in „${scene.place}“ nicht`);
      return;
    }
    if (Array.isArray(v) && v.length === 2 && isVec(v[1])) { if (v[1].some((n) => Math.abs(n) > 128)) bad(path, 'bad_spot', 'Versatz höchstens 128 Blöcke'); spot(v[0], `${path}[0]`, { figures }); return; }
    if (Array.isArray(v) && v.length > 1 && v.every((x) => typeof x === 'string')) { v.forEach((x, i) => spot(x, `${path}[${i}]`, { figures })); return; }
    bad(path, 'bad_spot', 'Stelle ist ein Anker, eine Person, [Stelle, [x, y, z]] oder eine Liste von Personen');
  }
  const figure = (id, path) => { if (typeof id !== 'string' || !inCast(id)) { bad(path, 'not_in_cast', `„${id}“ steht nicht in cast`); return false; } return true; };
  const figures = (node, path) => { if (!isObj(node)) { bad(path, 'not_object', 'Objekt { Person: … } erwartet'); return []; } return Object.entries(node).filter(([id]) => figure(id, `${path}.${id}`)); };
  const sound = (v, path) => {
    for (const [i, s] of listOf(v).entries()) {
      const p = Array.isArray(v) ? `${path}[${i}]` : path;
      const o = typeof s === 'string' ? { name: s } : s;
      if (!isObj(o)) { bad(p, 'bad_sound', 'Klang ist ein Name oder { name, start, at, gain }'); continue; }
      fields(o, ['name', 'start', 'at', 'gain'], p);
      if (!known(refs.sounds, o.name)) bad(p, 'unknown_sound', `Klang „${o.name}“ gibt es nicht`);
      seconds(o.start, `${p}.start`); number(o.gain, `${p}.gain`, 0, 1);
      if (o.at !== undefined) spot(o.at, `${p}.at`);
    }
  };
  const music = (v, path) => { if (v !== undefined && v !== 'still' && v !== 'ort' && !known(refs.music, v)) bad(path, 'unknown_music', `Stück „${v}“ gibt es nicht (dazu: still, ort)`); };
  const sky = (v, path) => { if (v === undefined || v === null) return; if (!isObj(v)) { bad(path, 'bad_sky', '{ hour } erwartet'); return; } fields(v, ['hour', 'time'], path); if (!isNum(v.hour) || v.hour < 0 || v.hour > 48) bad(`${path}.hour`, 'bad_number', 'Uhrzeit von 0 bis 24 (bis 48 für eine Fahrt über Mitternacht)'); seconds(v.time, `${path}.time`); };
  const weather = (v, path) => { if (v === undefined || v === null) return; const kind = typeof v === 'string' ? v : v?.kind; if (!WEATHERS.includes(kind)) bad(path, 'bad_weather', `Wetter ist eines von ${WEATHERS.join(', ')}`); if (isObj(v)) { fields(v, ['kind', 'strength', 'time'], path); number(v.strength, `${path}.strength`, 0, kind === 'fog' ? 2 : 1); seconds(v.time, `${path}.time`); } };
  const cells = (v, path) => { if (!Array.isArray(v) || !v.length || v.length > 4096 || !v.every((c) => isVec(c) || (Array.isArray(c) && c.length === 4 && isVec(c.slice(0, 3)) && typeof c[3] === 'string'))) bad(path, 'bad_cells', 'Liste von [x, y, z] relativ zum Anker, wahlweise [x, y, z, Block]'); else for (const c of v) if (c[3] !== undefined && !known(refs.blocks, c[3])) { bad(path, 'unknown_block', `Block „${c[3]}“ gibt es nicht`); break; } };
  const when = (v, path) => {
    if (v === undefined) return;
    if (!isObj(v)) { bad(path, 'bad_when', '{ peaceful }, { done }, { open }, { chosen } oder { unchosen } erwartet'); return; }
    fields(v, ['peaceful', 'done', 'open', 'chosen', 'unchosen'], path);
    if (v.peaceful !== undefined && typeof v.peaceful !== 'boolean') bad(`${path}.peaceful`, 'bad_when', 'true oder false');
    for (const key of ['done', 'open']) for (const ref of listOf(v[key])) stepRef(ref, `${path}.${key}`);
    for (const key of ['chosen', 'unchosen']) for (const ref of listOf(v[key])) if (!known(refs.choices, ref)) bad(`${path}.${key}`, 'unknown_choice', `Wahl „${ref}“ gibt es nicht (person/antwort)`);
  };
  const stepRef = (ref, path) => { const [c, s] = String(ref).split('/'); if (refs.chapters && !refs.chapters[c]) bad(path, 'unknown_chapter', `Kapitel „${c}“ gibt es nicht`); else if (refs.chapters && !refs.chapters[c].has(s)) bad(path, 'unknown_step', `Schritt „${s}“ gibt es in „${c}“ nicht`); };
  const prop = (o, path, fresh) => {
    if (o === null) return;
    if (!isObj(o)) { bad(path, 'not_object', '{ kind, at } oder null erwartet'); return; }
    fields(o, ['kind', 'at', 'to', 'via', 'start', 'time', 'ease', 'yaw', 'turn', 'size', 'mode', 'text', 'glow', 'count', 'radius', 'color', 'riders', 'tie'], path);
    if (o.kind === undefined ? fresh : !known(refs.props, o.kind)) bad(`${path}.kind`, 'unknown_prop', `Gegenstand „${o.kind}“ gibt es nicht`);
    if (o.at !== undefined) spot(o.at, `${path}.at`); else if (fresh) bad(`${path}.at`, 'bad_spot', 'at fehlt');
    if (o.to !== undefined) spot(o.to, `${path}.to`);
    for (const [i, v] of listOf(o.via).entries()) spot(v, `${path}.via[${i}]`);
    if (o.tie !== undefined && o.tie !== null) spot(o.tie, `${path}.tie`);
    if (Array.isArray(o.glow) && o.glow.length !== 2) bad(`${path}.glow`, 'bad_number', 'Zahl oder [von, bis]');
    for (const g of listOf(o.glow)) number(g, `${path}.glow`, 0, 2);
    for (const id of listOf(o.riders)) figure(id, `${path}.riders`);
    seconds(o.start, `${path}.start`); seconds(o.time, `${path}.time`); ease(o.ease, `${path}.ease`);
    number(o.size, `${path}.size`, 0.05, 40); number(o.count, `${path}.count`, 1, 200); number(o.radius, `${path}.radius`, 0, 64);
  };

  // Auslöser
  const a = scene.after;
  if (!isObj(a)) bad('after', 'bad_after', 'after nennt den Auslöser');
  else {
    fields(a, AFTER, 'after');
    const kinds = ['chapter', 'world', 'region', 'scene', 'festival', 'side', 'build', 'hug'].filter((k) => a[k] !== undefined);
    if (kinds.length !== 1) bad('after', 'bad_after', 'genau einer von chapter+step, world, region, scene, festival, side, build, hug');
    if (a.chapter !== undefined) { if (a.step === undefined) bad('after.step', 'bad_after', 'step fehlt'); else stepRef(`${a.chapter}/${a.step}`, 'after'); }
    if (a.world !== undefined && a.world !== 'neu') bad('after.world', 'bad_after', 'nur „neu“');
    if (a.region !== undefined && !known(refs.places, a.region)) bad('after.region', 'unknown_place', `Ort „${a.region}“ gibt es nicht`);
    if (a.scene !== undefined && !known(refs.scenes, a.scene)) bad('after.scene', 'unknown_scene', `Szene „${a.scene}“ gibt es nicht`);
    if (a.festival !== undefined && !SEASONS.includes(a.festival)) bad('after.festival', 'bad_after', `Jahreszeit: ${SEASONS.join(', ')}`);
    if (a.side !== undefined && !known(refs.people, a.side)) bad('after.side', 'unknown_person', `Person „${a.side}“ gibt es nicht`);
    if (a.build !== undefined && !known(refs.builds, a.build)) bad('after.build', 'bad_after', `Bau „${a.build}“ gibt es nicht`);
    if (a.hug !== undefined && a.hug !== true) bad('after.hug', 'bad_after', 'nur true');
  }
  when(scene.when, 'when');
  number(scene.order, 'order', -1000, 1000);
  for (const key of ['agree', 'bars', 'alone', 'swap', 'wide']) if (scene[key] !== undefined && typeof scene[key] !== 'boolean') bad(key, 'bad_flag', 'true oder false');
  for (const key of ['start', 'end']) if (scene[key] !== undefined && !['weich', 'blende'].includes(scene[key])) bad(key, 'bad_flag', 'weich oder blende');
  if (scene.repeat !== undefined && scene.repeat !== 'tag') bad('repeat', 'bad_flag', 'nur „tag“');

  // Beteiligte
  if (cast.ich && cast.eins || cast.du && cast.zwei) bad('cast', 'bad_cast', 'entweder ich und du oder eins und zwei');
  for (const [id, c] of Object.entries(cast)) {
    const p = `cast.${id}`;
    if (!PLAYERS.includes(id) && !known(refs.people, id) && !known(refs.guardians, id)) bad(p, 'unknown_person', `Person „${id}“ gibt es nicht`);
    else if (!PLAYERS.includes(id) && refs.people && refs.guardians && !refs.people.has(id) && !refs.guardians.has(id)) bad(p, 'unknown_person', `Person „${id}“ gibt es nicht`);
    if (!isObj(c)) { bad(p, 'bad_cast', '{ at } erwartet'); continue; }
    fields(c, ['at', 'face', 'hidden', 'gesture', 'hold', 'free'], p);
    if (c.at !== undefined) spot(c.at, `${p}.at`); else if (refs.guardians?.has(id)) bad(`${p}.at`, 'bad_spot', 'ein Wächter braucht at');
    if (typeof c.at === 'string' && c.at === id) bad(`${p}.at`, 'bad_spot', 'eine Figur steht nicht an sich selbst');
    if (c.face !== undefined && !isNum(c.face)) spot(c.face, `${p}.face`);
    if (c.gesture !== undefined) gesture(id, c.gesture, `${p}.gesture`);
    if (c.hold !== undefined && c.hold !== null && !known(refs.items, c.hold)) bad(`${p}.hold`, 'unknown_item', `Gegenstand „${c.hold}“ gibt es nicht`);
  }
  function gesture(id, v, path) {
    if (v === null) return;
    const o = typeof v === 'string' ? { kind: v } : v;
    if (!isObj(o)) { bad(path, 'bad_gesture', 'Name oder { kind, start, target }'); return; }
    fields(o, ['kind', 'start', 'target', 'time'], path);
    const set = refs.guardians?.has(id) ? refs.poses : refs.gestures;
    if (!known(set, o.kind)) bad(path, 'unknown_gesture', `Geste „${o.kind}“ gibt es für „${id}“ nicht`);
    seconds(o.start, `${path}.start`); seconds(o.time, `${path}.time`);
    if (o.target !== undefined) spot(o.target, `${path}.target`);
  }
  sky(scene.sky, 'sky'); weather(scene.weather, 'weather');
  if (scene.season !== undefined && !SEASONS.includes(scene.season)) bad('season', 'bad_season', `Jahreszeit: ${SEASONS.join(', ')}`);
  music(scene.music, 'music');

  // Blockgruppen: nur im Bild anders
  const groups = isObj(scene.blocks) ? scene.blocks : {};
  if (scene.blocks !== undefined && !isObj(scene.blocks)) bad('blocks', 'not_object', '{ Name: { at, cells, show } } erwartet');
  for (const [id, g] of Object.entries(groups)) {
    const p = `blocks.${id}`;
    if (!isObj(g)) { bad(p, 'not_object', '{ at, cells, show } erwartet'); continue; }
    fields(g, ['at', 'cells', 'show', 'only'], p);
    spot(g.at, `${p}.at`, { figures: false }); cells(g.cells, `${p}.cells`);
    if (g.show !== undefined && !known(refs.blocks, g.show)) bad(`${p}.show`, 'unknown_block', `Block „${g.show}“ gibt es nicht`);
    if (g.only !== undefined && !known(refs.blocks, g.only)) bad(`${p}.only`, 'unknown_block', `Block „${g.only}“ gibt es nicht`);
  }
  for (const [id, o] of Object.entries(isObj(scene.props) ? scene.props : {})) prop(o, `props.${id}`, true);

  // Abschnitte
  if (!Array.isArray(scene.beats) || !scene.beats.length) { bad('beats', 'bad_beats', 'mindestens ein Abschnitt'); return out; }
  if (scene.beats.length > 40) bad('beats', 'bad_beats', 'höchstens 40 Abschnitte');
  if (isObj(scene.beats[0]) && !scene.beats[0].camera) bad('beats[0].camera', 'no_camera', 'der erste Abschnitt braucht eine Kamera');
  scene.beats.forEach((b, i) => {
    const p = `beats[${i}]`;
    if (!isObj(b)) { bad(p, 'not_object', 'Abschnitt muss ein Objekt sein'); return; }
    fields(b, BEAT_FIELDS, p);
    if (!Object.keys(b).length) bad(p, 'empty', 'leerer Abschnitt');
    when(b.when, `${p}.when`); seconds(b.time, `${p}.time`);
    if (b.camera !== undefined) listOf(b.camera).forEach((c, k) => shot(c, Array.isArray(b.camera) ? `${p}.camera[${k}]` : `${p}.camera`, k));
    if (b.text !== undefined) {
      if (typeof b.text !== 'string' || !b.text.trim()) bad(`${p}.text`, 'bad_text', 'Text fehlt');
      else {
        // Länge der längsten Fassung mit Namen (je zwölf Zeichen)
        const long = b.text.replace(/\{([^{}|]*)(?:\|([^{}|]*))?\}/g, (_, x, y = '') => { const n = x.replace(/[@&]/g, 'Xxxxxxxxxxxx'); return n.length > y.length ? n : y; });
        if (long.length > TEXT_MAX) bad(`${p}.text`, 'text_too_long', `${long.length} Zeichen, höchstens ${TEXT_MAX}`);
      }
    }
    if (b.say !== undefined) { if (b.text === undefined) bad(`${p}.text`, 'bad_text', 'say ohne text'); figure(b.say, `${p}.say`); }
    if (b.as !== undefined) { if (b.say === undefined) bad(`${p}.as`, 'bad_text', 'as ohne say'); name(b.as, `${p}.as`); }
    if (b.move !== undefined) for (const [id, v] of figures(b.move, `${p}.move`)) {
      const q = `${p}.move.${id}`, o = isObj(v) ? v : { to: v };
      if (isObj(v)) fields(v, ['to', 'via', 'speed', 'time', 'start', 'face', 'free', 'ease', 'near'], q);
      spot(o.to, `${q}.to`); for (const [k, w] of listOf(o.via).entries()) spot(w, `${q}.via[${k}]`);
      number(o.speed, `${q}.speed`, 0.3, 12); number(o.near, `${q}.near`, 0, 10); seconds(o.time, `${q}.time`, { min: 0.1 }); seconds(o.start, `${q}.start`); ease(o.ease, `${q}.ease`);
      if (o.face !== undefined && !isNum(o.face)) spot(o.face, `${q}.face`);
    }
    if (b.show !== undefined) for (const [id, v] of figures(b.show, `${p}.show`)) {
      const q = `${p}.show.${id}`, o = isObj(v) ? v : { at: v };
      if (isObj(v)) fields(v, ['at', 'start', 'face'], q);
      if (o.at !== undefined && o.at !== true) spot(o.at, `${q}.at`); seconds(o.start, `${q}.start`);
      if (o.face !== undefined && !isNum(o.face)) spot(o.face, `${q}.face`);
    }
    if (b.hide !== undefined) for (const id of isObj(b.hide) ? Object.keys(b.hide) : listOf(b.hide)) { figure(id, `${p}.hide`); if (isObj(b.hide)) seconds(b.hide[id], `${p}.hide.${id}`); }
    if (b.face !== undefined) for (const [id, v] of figures(b.face, `${p}.face`)) { const o = isObj(v) ? v : { to: v }; if (isObj(v)) fields(v, ['to', 'start', 'time'], `${p}.face.${id}`); if (!isNum(o.to)) spot(o.to, `${p}.face.${id}`); }
    if (b.gesture !== undefined) for (const [id, v] of figures(b.gesture, `${p}.gesture`)) gesture(id, v, `${p}.gesture.${id}`);
    if (b.hold !== undefined) for (const [id, v] of figures(b.hold, `${p}.hold`)) if (v !== null && !known(refs.items, v)) bad(`${p}.hold.${id}`, 'unknown_item', `Gegenstand „${v}“ gibt es nicht`);
    if (b.sound !== undefined) sound(b.sound, `${p}.sound`);
    music(b.music, `${p}.music`); sky(b.sky, `${p}.sky`); weather(b.weather, `${p}.weather`);
    if (b.fade !== undefined) { const o = isObj(b.fade) ? b.fade : { to: b.fade }; if (isObj(b.fade)) fields(b.fade, ['to', 'start', 'time'], `${p}.fade`); if (!FADES.includes(o.to)) bad(`${p}.fade`, 'bad_fade', `Blende ist eine von ${FADES.join(', ')}`); seconds(o.start, `${p}.fade.start`); seconds(o.time, `${p}.fade.time`); }
    if (b.title !== undefined) { const o = isObj(b.title) ? b.title : { text: b.title }; if (isObj(b.title)) { fields(b.title, ['text', 'sub', 'start', 'time', 'low'], `${p}.title`); if (o.low !== undefined && typeof o.low !== 'boolean') bad(`${p}.title.low`, 'bad_flag', 'true oder false'); } name(o.text, `${p}.title`); if (o.sub !== undefined) name(o.sub, `${p}.title.sub`); }
    if (b.build !== undefined) {
      if (!isObj(b.build)) bad(`${p}.build`, 'not_object', '{ Gruppe: { time, order } } erwartet');
      else for (const [id, v] of Object.entries(b.build)) {
        const q = `${p}.build.${id}`;
        if (!Object.hasOwn(groups, id)) bad(q, 'unknown_group', `Blockgruppe „${id}“ fehlt in blocks`);
        if (v === true) continue;
        if (!isObj(v)) { bad(q, 'not_object', 'true oder { time, start, order, to, sound }'); continue; }
        fields(v, ['time', 'start', 'order', 'to', 'sound'], q);
        seconds(v.time, `${q}.time`); seconds(v.start, `${q}.start`);
        if (v.order !== undefined && !BUILD_ORDERS.includes(v.order)) bad(`${q}.order`, 'bad_order', `Reihenfolge ist eine von ${BUILD_ORDERS.join(', ')}`);
        if (v.to !== undefined && !known(refs.blocks, v.to)) bad(`${q}.to`, 'unknown_block', `Block „${v.to}“ gibt es nicht`);
        if (v.sound !== undefined && !known(refs.sounds, v.sound)) bad(`${q}.sound`, 'unknown_sound', `Klang „${v.sound}“ gibt es nicht`);
      }
    }
    if (b.props !== undefined) { if (!isObj(b.props)) bad(`${p}.props`, 'not_object', '{ Name: { kind, at } } erwartet'); else for (const [id, o] of Object.entries(b.props)) { prop(o, `${p}.props.${id}`, !defined.has(id)); defined.add(id); } }
    for (const [k, l] of listOf(b.light).entries()) {
      const q = Array.isArray(b.light) ? `${p}.light[${k}]` : `${p}.light`;
      if (!isObj(l)) { bad(q, 'not_object', '{ at, radius, strength } erwartet'); continue; }
      fields(l, ['at', 'radius', 'strength', 'start', 'time'], q); spot(l.at, `${q}.at`); number(l.radius, `${q}.radius`, 1, 24); number(l.strength, `${q}.strength`, 0, 1); seconds(l.time, `${q}.time`); seconds(l.start, `${q}.start`);
    }
    if (b.thread !== undefined) for (const [id, v] of figures(b.thread, `${p}.thread`)) if (v !== null) spot(v, `${p}.thread.${id}`);
    if (b.beacon !== undefined && b.beacon !== null) spot(b.beacon, `${p}.beacon`);
    for (const [k, v] of listOf(b.particles).entries()) {
      const q = Array.isArray(b.particles) ? `${p}.particles[${k}]` : `${p}.particles`;
      if (!isObj(v)) { bad(q, 'not_object', '{ kind, at } erwartet'); continue; }
      fields(v, ['kind', 'at', 'start', 'time', 'count', 'radius', 'color', 'size'], q);
      if (!known(refs.particles, v.kind)) bad(`${q}.kind`, 'unknown_particles', `Teilchen „${v.kind}“ gibt es nicht`);
      spot(v.at, `${q}.at`); seconds(v.start, `${q}.start`); seconds(v.time, `${q}.time`); number(v.count, `${q}.count`, 1, 200); number(v.radius, `${q}.radius`, 0, 64); number(v.size, `${q}.size`, 0.02, 8);
    }
    if (b.choice !== undefined) {
      if (!isObj(b.choice)) bad(`${p}.choice`, 'not_object', '{ chapter, step, options } erwartet');
      else {
        fields(b.choice, ['chapter', 'step', 'options', 'wrong'], `${p}.choice`);
        stepRef(`${b.choice.chapter}/${b.choice.step}`, `${p}.choice`);
        if (!isObj(b.choice.options) || Object.keys(b.choice.options).length < 2) bad(`${p}.choice.options`, 'bad_choice', '{ antwort: Beschriftung } mit mindestens zwei Einträgen');
        else for (const [k, v] of Object.entries(b.choice.options)) name(v, `${p}.choice.options.${k}`);
        const { wrong } = b.choice, reply = (v, path) => { if (typeof v !== 'string' || !v.trim() || v.length > TEXT_MAX) bad(path, 'bad_text', `1 bis ${TEXT_MAX} Zeichen`); };
        if (isObj(wrong)) for (const [k, v] of Object.entries(wrong)) {
          if (!isObj(b.choice.options) || !Object.hasOwn(b.choice.options, k)) bad(`${p}.choice.wrong.${k}`, 'unknown_answer', `Antwort „${k}“ steht nicht in options`);
          reply(v, `${p}.choice.wrong.${k}`);
        } else if (wrong !== undefined) reply(wrong, `${p}.choice.wrong`);
        if (scene.agree === false) bad(`${p}.choice`, 'bad_choice', 'eine Entscheidung braucht eine Szene mit Zustimmung');
        if (scene.beats[i + 1] === undefined) bad(`${p}.choice`, 'bad_choice', 'nach einer Entscheidung folgt mindestens ein Abschnitt');
      }
    }
  });
  function shot(c, p) {
    if (!isObj(c)) { bad(p, 'not_object', '{ shot, … } erwartet'); return; }
    if (!Object.hasOwn(SHOTS, c.shot)) { bad(`${p}.shot`, 'unknown_shot', `Einstellung „${c.shot}“ gibt es nicht (${Object.keys(SHOTS).join(', ')})`); return; }
    fields(c, [...SHOT_COMMON, ...SHOTS[c.shot]], p);
    seconds(c.time, `${p}.time`); seconds(c.blend, `${p}.blend`, { max: 10 }); ease(c.ease, `${p}.ease`);
    for (const z of listOf(c.zoom)) number(z, `${p}.zoom`, 0.5, 6);
    if (Array.isArray(c.zoom) && c.zoom.length !== 2) bad(`${p}.zoom`, 'bad_number', 'Zahl oder [von, bis]');
    if (c.shake !== undefined) { const s = isObj(c.shake) ? c.shake : { strength: c.shake }; if (isObj(c.shake)) fields(c.shake, ['strength', 'start', 'time'], `${p}.shake`); number(s.strength, `${p}.shake`, 0, 1); }
    if (c.free !== undefined && typeof c.free !== 'boolean') bad(`${p}.free`, 'bad_flag', 'true oder false');
    if (c.side !== undefined && !['links', 'rechts'].includes(c.side)) bad(`${p}.side`, 'bad_side', 'links oder rechts');
    const need = { fest: ['at', 'look'], fahrt: ['from', 'to', 'look'], folgen: ['on'], umkreisen: ['around'], nah: ['on'], schulter: ['from', 'on'], alle: ['on'] }[c.shot];
    for (const key of need) if (c[key] === undefined) bad(`${p}.${key}`, 'missing', `${c.shot} braucht ${key}`);
    if (c.shot === 'nah' || c.shot === 'schulter' || c.shot === 'folgen') for (const key of c.shot === 'schulter' ? ['from', 'on'] : ['on']) { if (c[key] !== undefined) figure(c[key], `${p}.${key}`); }
    else if (c.shot === 'alle') { for (const id of listOf(c.on)) figure(id, `${p}.on`); }
    else for (const key of ['at', 'from', 'to', 'around']) if (c[key] !== undefined) spot(c[key], `${p}.${key}`);
    for (const key of ['look', 'lookTo']) if (c[key] !== undefined) spot(c[key], `${p}.${key}`);
    for (const [k, v] of listOf(c.via).entries()) spot(v, `${p}.via[${k}]`);
    if (c.offset !== undefined && !isVec(c.offset)) bad(`${p}.offset`, 'bad_spot', '[x, y, z] erwartet');
    number(c.angle, `${p}.angle`, -720, 720); number(c.von, `${p}.von`, -360, 360); number(c.distance, `${p}.distance`, 0.5, 64); number(c.height, `${p}.height`, -20, 40);
  }
  return out;
}
