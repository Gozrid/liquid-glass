// presets.js — Klangschmiede: Werksklänge, Zufallsgeneratoren und Zwillinge der Sperrzone-Rezepte – rein (kein DOM, einziger Import core/patch.js)
//
// PRESETS     [{ id, name, cat, tags, twin?, patch }]  Werksklänge; patch ist normalisiert (normalize(patch) ändert nichts). twin = Name des
//             Sperrzone-Rezepts, dem der Klang nachgebaut ist; solche Patches tragen use.shooter.name (Feld „Ziel“ der App).
// GENERATORS  [{ id, name, cat, hint, make(rnd) }]     make(rnd) → normalisierter Patch mit gen = id und cat; rnd() liefert 0 … 1.
//             Jeder Generator streut in Bereichen, die zu seiner Art passen (ein Laser klingt immer nach Laser). Mehrere Generatoren
//             einer Rubrik: der erste ist der Hauptgenerator (genByCat liefert alle).
// TWINS       { <rezept>: <preset-id> }                Für schuss.<art>.nah und .fern gibt es keine eigenen Zwillinge, nur .ich.
//
// Zwillinge sind Nachbauten, keine Kopien: gleicher Aufbau und dieselben Zahlen wie die Rezepte in shooter.js (Abschnitt 8b), so weit das
// Format sie hergibt. Der Zufall ist ein anderer (eigene Saat je Schicht), die Abtastwerte sind also verschieden; Dauer, Schwerpunkt,
// Bänder und Lautheit liegen nah am Original (Tor W-3, Bericht unter .claude/sfx-tests/out/w/).

import { normalize } from '../../../../core/patch.js';

// ---------------------------------------------------------------------------------------------------------------------------
// Bausteine zum Schreiben von Patches (normalize ergänzt alles Übrige mit Vorgaben)
// ---------------------------------------------------------------------------------------------------------------------------
/** Schicht: id, Name, Quelle, Kette, Lage ({ at, len, gain, pan, vary, rep }). */
const lay = (id, name, src, fx = [], o = {}) => ({ id, name, src, fx, ...o });
/** Wiederholungen einer Schicht. */
const rep = (n, dt, gainK = 0.6, dtK = 1) => ({ n, dt, dtK, gainK });

/** Quellen */
const osc = (f, o = {}) => ({ type: 'osc', wave: 'sine', f, ...o });
const noise = (color = 'white', rate = 1) => ({ type: 'noise', color, rate });
const click = (dur = 0.002) => ({ type: 'click', dur });
const pulse = (T, b = 1.2) => ({ type: 'pulse', shape: 'friedlander', T, b });
const nwave = (T) => ({ type: 'pulse', shape: 'nwave', T });
const modal = (modes, strike = 0) => ({ type: 'modal', modes, strike });
const pluck = (f, tau = 0.5, bright = 0.5) => ({ type: 'pluck', f, tau, bright });
const grains = (o) => ({ type: 'grains', ...o });
const tone = (f, dur, o = {}) => ({ type: 'tone', wave: 'sine', f, dur, vol: 0.5, attack: 0.002, ...o });
const burst = (ftype, f, dur, o = {}) => ({ type: 'burst', ftype, f, dur, vol: 0.5, attack: 0.001, ...o });

/** Bausteine */
const lp = (f, f2 = 0, q = 0.707, poles = 2) => ({ type: 'lp', f, f2, q, poles });
const hp = (f, f2 = 0, q = 0.707, poles = 2) => ({ type: 'hp', f, f2, q, poles });
const bp = (f, f2 = 0, q = 1.5, poles = 2) => ({ type: 'bp', f, f2, q, poles });
const bell = (f, db, q = 1) => ({ type: 'bell', f, db, q });
const shelf = (side, f, db) => ({ type: 'shelf', side, f, db });
const adsr = (att, dec, sus = 0, rel = 0.02) => ({ type: 'adsr', att, dec, sus, rel });
const decay = (tau, attack = 0) => ({ type: 'decay', attack, tau });
const env = (pts) => ({ type: 'env', pts });
const fade = (outT, inT = 0) => ({ type: 'fade', inT, outT });
const drive = (k) => ({ type: 'drive', k });
const fold = (k) => ({ type: 'fold', k });
const crush = (bits, down = 1) => ({ type: 'crush', bits, down });
const comb = (delay, fb, damp = 0) => ({ type: 'comb', delay, fb, damp });
const echo = (taps, lpF = 0) => ({ type: 'echo', taps, lp: lpF });
const delay = (time, fb, mix, lpF = 0) => ({ type: 'delay', time, fb, mix, lp: lpF });
const reverb = (room, mix) => ({ type: 'reverb', room, mix });
const chorus = (o = {}) => ({ type: 'chorus', ...o });
const trem = (f, depth, shape = 'sine') => ({ type: 'trem', f, depth, shape });
const ring = (f, f2 = 0, mix = 1) => ({ type: 'ring', f, f2, mix });
const flutter = (rate, depth) => ({ type: 'flutter', rate, depth });
const gain = (db) => ({ type: 'gain', db });
const dc = () => ({ type: 'dc' });
const norm = (peak = 1) => ({ type: 'norm', peak });

/**
 * Patch aus den Angaben (Vorgaben: selbsttätige Länge, 3 Varianten, Streuung Tonhöhe 4 %, Zeit 6 %, Spitze 0,98). Dauertöne (Rechteck, Sinus)
 * bekommen eine niedrigere Spitze, damit sie in der Bibliothek nicht viel lauter wirken als der Rest (Ziel: höchstens rund −11 LUFS).
 */
const patch = ({ len = 0, n = 3, vary = {}, layers, master = [], ch = 1, note = '', seed = 1, use = {}, peak = 0.98 }) => ({
  format: 'klang/1', len, ch, n, seed, vary: { pitch: 0.04, time: 0.06, gain: 0, ...vary }, peak, dc: true, layers, master, note, use,
});

const PRESETS_RAW = [];
/**
 * Generator, der Klänge dieser Art würfelt (patch.gen): Würfeln in der Schmiede nimmt dann genau ihn statt eines beliebigen der Rubrik.
 * Nur, wo der Werksklang wirklich zu dem passt, was der Generator baut.
 */
const GEN_OF = {
  ...Object.fromEntries(['gewehr', 'maschinenpistole', 'schrotflinte', 'praezisionsgewehr', 'scharfschuetzengewehr', 'maschinengewehr', 'pistole'].map((id) => [id, 'schuss'])),
  explosion: 'explosion', 'explosion-fern': 'explosion', 'granate-dumpf': 'explosion',
  ...Object.fromEntries(['beton', 'metall', 'holz', 'sand', 'koerper'].map((k) => [`einschlag-${k}`, 'einschlag'])),
  ...Object.fromEntries(['stein', 'metall', 'holz', 'sand'].map((k) => [`schritt-${k}`, 'schritt'])),
  ...Object.fromEntries(['pumpe', 'verschluss', 'magazin-raus', 'magazin-rein', 'verschluss-vor', 'leer'].map((id) => [id, 'mechanik'])),
  tick: 'klick', taste: 'klick', schalter: 'klick', sieg: 'signal', niederlage: 'signal',
  'retro-muenze': 'muenze', 'retro-laser': 'laser', 'retro-sprung': 'sprung', 'retro-verstaerkung': 'verstaerkung',
  wusch: 'wusch', windstoss: 'natur', tropfen: 'natur', knistern: 'natur', donner: 'natur',
};
/** Werksklang anmelden. twin: Rezeptname in Sperrzone. */
function def(id, name, cat, tags, p, twin = null) {
  const raw = { ...p, name, cat, gen: GEN_OF[id] || '' };
  if (twin) raw.use = { ...(p.use || {}), shooter: { name: twin } };
  PRESETS_RAW.push({ id, name, cat, tags, ...(twin ? { twin } : {}), patch: normalize(raw) });
}

// ---------------------------------------------------------------------------------------------------------------------------
// Zwillinge: Schüsse. Zahlen wie SCHUSS, SCHICHT und MECH in shooter.js; Aufbau wie makeShot(…, 'ich').
// ---------------------------------------------------------------------------------------------------------------------------
/** T Druckstoß, crack Knall, f → f2 Körper, body Körper-Dauer, drive Sättigung, cut0 → cut1 Tiefpass der Rauschfahne, noise Rausch-Dauer,
 *  tauLo/tauHi Abklingzeiten, mech/mechAt Mechanik, sub Pegel des Subs, mix Pegel der Schichten. */
const SCHUSS = {
  rifle: { T: 0.0035, crack: 0.0015, f: 170, f2: 58, body: 0.09, drive: 2.5, cut0: 7000, cut1: 600, noise: 0.18, tauLo: 0.055, tauHi: 0.014, mech: 'bolt', mechAt: [0.038, 0.078], sub: 0.5, mix: { body: 0.35, sub: 0.6, lo: 1.5, hi: 3 } },
  smg: { T: 0.0025, crack: 0.001, f: 230, f2: 90, body: 0.06, drive: 2, cut0: 8000, cut1: 900, noise: 0.11, tauLo: 0.035, tauHi: 0.01, mech: 'bolt', mechAt: [0.028, 0.058], sub: 0.3, mix: { body: 0.35, sub: 1, lo: 1.5, hi: 3 } },
  shotgun: { T: 0.006, crack: 0.0025, f: 110, f2: 42, body: 0.16, drive: 3.5, cut0: 4500, cut1: 300, noise: 0.38, tauLo: 0.11, tauHi: 0.022, mech: null, mechAt: [], sub: 0.9, mix: { body: 0.3, sub: 0.5, lo: 4, hi: 8 } },
  dmr: { T: 0.0045, crack: 0.0018, f: 150, f2: 52, body: 0.12, drive: 3, cut0: 6000, cut1: 450, noise: 0.26, tauLo: 0.075, tauHi: 0.016, mech: 'bolt', mechAt: [0.045, 0.095], sub: 0.7, mix: { body: 0.35, sub: 0.6, lo: 3, hi: 6 } },
  sniper: { T: 0.0055, crack: 0.002, f: 95, f2: 38, body: 0.18, drive: 3.5, cut0: 5000, cut1: 350, noise: 0.5, tauLo: 0.14, tauHi: 0.02, mech: null, mechAt: [], sub: 1, mix: { body: 0.3, sub: 0.5, lo: 4, hi: 8 } },
  lmg: { T: 0.0042, crack: 0.0016, f: 135, f2: 50, body: 0.11, drive: 3, cut0: 5500, cut1: 500, noise: 0.22, tauLo: 0.065, tauHi: 0.015, mech: 'heavy', mechAt: [0.04, 0.085], sub: 0.7, mix: { body: 0.3, sub: 0.5, lo: 2.5, hi: 6 } },
  pistol: { T: 0.0022, crack: 0.001, f: 250, f2: 95, body: 0.05, drive: 2, cut0: 7500, cut1: 1000, noise: 0.1, tauLo: 0.03, tauHi: 0.009, mech: 'slide', mechAt: [0.022, 0.048], sub: 0.2, mix: { body: 0.6, sub: 1, lo: 1.2, hi: 2.5 } },
};
const SCHICHT = { click: 0.9, fried: 1, body: 0.9, lo: 0.8, hi: 0.6, sub: 1, loF: 1, loHp: 150 };
/** Resonanzen der Mechanik: [Hz, ms, Pegel] */
const MECH = {
  bolt: [[1850, 9, 1], [3120, 6, 0.7], [4780, 4, 0.5], [640, 14, 0.6]],
  heavy: [[1320, 12, 1], [2450, 8, 0.7], [3900, 5, 0.4], [420, 20, 0.8]],
  slide: [[2300, 7, 1], [3650, 5, 0.6], [5400, 3, 0.4], [900, 10, 0.5]],
};
/** Resonanzen umrechnen: Frequenzen mal fk, Pegel mal g. */
const modesOf = (modes, fk = 1, g = 1) => modes.map(([f, t, p]) => [Math.round(f * fk), t, Math.min(1, p * g)]);
/** Pegel über 4 (Grenze von LAYER.gain): die Schicht bekommt höchstens 4, der Rest kommt als Baustein „Pegel“ in die Kette. */
const lvl = (g) => Math.min(4, g);
const boost = (g) => (g > 4 ? [gain(Math.round(2000 * Math.log10(g / 4)) / 100)] : []);
/** Länge, die Resonanzen brauchen (7 Abklingzeiten der längsten). */
const modalLen = (modes) => Math.max(...modes.map((m) => m[1])) * 0.007 + 0.002;

/** Schuss im Schichtmodell: Knall, Druckstoß, Körper (gesättigt), Rauschfahne tief und hoch, Mechanik, Sub; Summe gesättigt. */
function shotPatch(P, { n = 4 } = {}) {
  const X = { ...SCHICHT, ...P.mix };
  const layers = [
    lay('knall', 'Knall', click(P.crack), [], { len: 0.01, gain: X.click }),
    lay('druck', 'Druckstoß', pulse(P.T), [], { len: P.T * 4 + 0.002, gain: X.fried }),
    lay('koerper', 'Körper', osc(P.f, { f2: P.f2 }), [decay(P.body / 3, 0.001), fade(0.01), drive(P.drive), dc()], { len: P.body, gain: X.body }),
    lay('tief', 'Rauschfahne tief', noise('pink'), [hp(X.loHp), lp(P.cut0 * X.loF, P.cut1), decay(P.tauLo), fade(P.noise * 0.25), ...boost(X.lo)], { len: P.noise, gain: lvl(X.lo) }),
    lay('hoch', 'Rauschfahne hoch', noise('white'), [hp(2500), lp(P.cut0, P.cut0 * 0.5), decay(P.tauHi), ...boost(X.hi)], { len: P.noise, gain: lvl(X.hi) }),
  ];
  if (P.mech) {
    const m = MECH[P.mech];
    layers.push(lay('mechanik', 'Mechanik', modal(m), [], { at: P.mechAt[0], len: modalLen(m), gain: 0.35, rep: rep(2, P.mechAt[1] - P.mechAt[0], 1) }));
  }
  layers.push(lay('sub', 'Sub', osc(55, { f2: 45 }), [decay(0.035, 0.003), fade(0.01), dc()], { len: 0.08, gain: P.sub * X.sub }));
  return patch({ len: P.noise + 0.06, n, vary: { pitch: 0.04, time: 0.08 }, layers, master: [drive(1.6), fade(0.02)] });
}
const SHOT_NAMES = [
  ['rifle', 'gewehr', 'Gewehr', ['Sturmgewehr', 'Schuss', 'automatisch']],
  ['smg', 'maschinenpistole', 'Maschinenpistole', ['MP', 'Schuss', 'schnell']],
  ['shotgun', 'schrotflinte', 'Schrotflinte', ['Flinte', 'Schuss', 'wuchtig']],
  ['dmr', 'praezisionsgewehr', 'Präzisionsgewehr', ['Halbautomatik', 'Schuss']],
  ['sniper', 'scharfschuetzengewehr', 'Scharfschützengewehr', ['Sniper', 'Schuss', 'laut', 'Nachhall']],
  ['lmg', 'maschinengewehr', 'Maschinengewehr', ['MG', 'Schuss', 'schwer']],
  ['pistol', 'pistole', 'Pistole', ['Handfeuerwaffe', 'Schuss', 'kurz']],
];
for (const [kind, id, name, tags] of SHOT_NAMES) {
  const p = shotPatch(SCHUSS[kind]);
  p.note = `Nachbau von schuss.${kind}.ich (Sperrzone): Knall, Druckstoß, Körper mit Sättigung, tiefe und hohe Rauschfahne,${SCHUSS[kind].mech ? ' Mechanik,' : ''} Sub.`;
  def(id, name, 'waffe', tags, p, `schuss.${kind}.ich`);
}

// ---------------------------------------------------------------------------------------------------------------------------
// Waffen ohne Vorbild
// ---------------------------------------------------------------------------------------------------------------------------
def('schalldaempfer', 'Schalldämpfer', 'waffe', ['Pistole', 'leise', 'gedämpft', 'Schuss'], patch({
  len: 0.16, n: 4, vary: { pitch: 0.05, time: 0.06 },
  layers: [
    lay('knall', 'Knall', click(0.0008), [lp(6000)], { len: 0.01, gain: 0.35 }),
    lay('puff', 'Puff', noise('pink'), [bp(1100, 500, 0.8), decay(0.014, 0.0005), norm()], { len: 0.07, gain: 0.9 }),
    lay('koerper', 'Körper', osc(260, { f2: 110 }), [decay(0.012, 0.0005), fade(0.006), drive(1.5), dc()], { len: 0.04, gain: 0.6 }),
    lay('schlitten', 'Schlitten', modal(MECH.slide), [], { at: 0.02, len: 0.06, gain: 0.3, rep: rep(2, 0.026, 0.8) }),
  ],
  master: [lp(5500), fade(0.02)],
}));
def('laser', 'Laser', 'waffe', ['Science-Fiction', 'Strahl', 'Schuss', 'Zap'], patch({
  len: 0.24, n: 4, vary: { pitch: 0.06, time: 0.05 },
  layers: [
    lay('strahl', 'Strahl', osc(2600, { f2: 260, glide: 0.16, fm: 2.5, fmRatio: 1.5, fmTau: 0.06 }), [decay(0.06, 0.001), fade(0.03)], { len: 0.22, gain: 1 }),
    lay('summen', 'Summen', osc(1300, { wave: 'square', f2: 130, glide: 0.16 }), [lp(5000), decay(0.04, 0.001), fade(0.02)], { len: 0.18, gain: 0.25 }),
    lay('zischen', 'Zischen', noise('white'), [hp(4000), decay(0.012)], { len: 0.05, gain: 0.25 }),
  ],
  master: [fade(0.02)],
}));
def('plasma', 'Plasma', 'waffe', ['Science-Fiction', 'Energie', 'Schuss', 'wabernd'], patch({
  len: 0.45, n: 4, vary: { pitch: 0.06, time: 0.06 },
  layers: [
    lay('kugel', 'Kugel', osc(190, { wave: 'sawtooth', f2: 55, glide: 0.35, vib: 0.18, vibF: 28 }), [lp(2400, 300, 2), drive(2), decay(0.12, 0.004), fade(0.05)], { len: 0.42, gain: 0.8 }),
    lay('sub', 'Sub', osc(90, { f2: 40 }), [decay(0.08, 0.003), fade(0.03), dc()], { len: 0.3, gain: 0.6 }),
    lay('knistern', 'Knistern', noise('white', 0.3), [bp(3000, 1200, 1), flutter(60, 0.8), decay(0.1)], { len: 0.35, gain: 0.8 }),
    lay('einsatz', 'Einsatz', click(0.003), [lp(3000)], { len: 0.01, gain: 0.5 }),
  ],
  master: [fade(0.04)],
}));

// ---------------------------------------------------------------------------------------------------------------------------
// Explosionen: Zwillinge wie makeBoom (nah/fern) und zischen; dazu dumpfe Granate, Feuerwerk
// ---------------------------------------------------------------------------------------------------------------------------
/** Explosion wie makeBoom: Druckstoß (gesättigt), Knall, Körper 70 → 28 Hz, Sub 38 Hz, Rauschen, Trümmer (nur nah). */
function boomPatch({ fern = false, T = 0.012, f = 70, f2 = 28, sub = 38, cut = fern ? 600 : 2500, tau = fern ? 0.7 : 0.35, grainsN = 70, len = fern ? 2.4 : 1.8 } = {}) {
  const layers = [
    lay('druck', 'Druckstoß', pulse(T), [drive(4), dc()], { len: Math.max(0.06, T * 4 + 0.01), gain: 0.9 }),
  ];
  if (!fern) layers.push(lay('knall', 'Knall', click(0.003), [], { len: 0.01, gain: 0.8 }));
  layers.push(
    lay('koerper', 'Körper', osc(f, { f2 }), [decay(0.2, 0.004), fade(0.05), dc()], { len: 0.6, gain: 0.8 }),
    lay('sub', 'Sub', osc(sub), [decay(0.14, 0.01), fade(0.05), dc()], { len: 0.4, gain: 0.6 }),
    lay('rauschen', 'Rauschen', noise('pink'), [hp(40), lp(cut, 90), decay(tau, fern ? 0.03 : 0.004), norm()], { len: len - 0.1, gain: 0.9 }),
  );
  if (!fern && grainsN) layers.push(lay('truemmer', 'Trümmer', grains({ n: grainsN, t0: 0.3, t1: 1.4, f0: 1500, f1: 5000, d0: 0.004, d1: 0.01, q: 2.5, dens: 2.2 }), [], { len: 1.45, gain: 0.12 }));
  const master = fern ? [lp(600), echo([[0.25, -7]], 500), fade(0.1)] : [fade(0.1)];
  return patch({ len, n: 3, vary: { pitch: 0.06, time: 0.04 }, layers, master });
}
def('explosion', 'Explosion', 'explosion', ['Granate', 'nah', 'Trümmer', 'Druck'], { ...boomPatch(), note: 'Nachbau von explosion.nah (Sperrzone): Druckstoß, Knall, Körper, Sub, Rauschen und 70 Trümmerkörner.' }, 'explosion.nah');
def('explosion-fern', 'Explosion fern', 'explosion', ['Granate', 'fern', 'dumpf', 'Echo'], { ...boomPatch({ fern: true }), note: 'Nachbau von explosion.fern (Sperrzone): Druckstoß, Körper, Sub, dumpfes Rauschen, Tiefpass 600 Hz und ein Echo nach 250 ms.' }, 'explosion.fern');
def('granate-dumpf', 'Dumpfe Granate', 'explosion', ['Granate', 'gedämpft', 'unter Wasser', 'Erde'], patch({
  len: 1.7, n: 3, vary: { pitch: 0.06, time: 0.05 },
  layers: [
    lay('druck', 'Druckstoß', pulse(0.018), [drive(3), lp(400), dc()], { len: 0.09, gain: 1 }),
    lay('koerper', 'Körper', osc(58, { f2: 24 }), [decay(0.25, 0.006), fade(0.08), dc()], { len: 0.8, gain: 0.9 }),
    lay('rumpeln', 'Rumpeln', noise('brown'), [lp(500, 70), decay(0.45, 0.01), norm()], { len: 1.6, gain: 0.8 }),
    lay('erde', 'Erde', grains({ n: 30, t0: 0.08, t1: 0.9, f0: 300, f1: 1200, d0: 0.006, d1: 0.02, q: 1.2, dens: 1.6 }), [lp(1500)], { len: 0.95, gain: 0.25 }),
  ],
  master: [lp(900), fade(0.15)],
}));
def('feuerwerk', 'Feuerwerk', 'explosion', ['Rakete', 'Pfeifen', 'Knistern', 'Silvester'], patch({
  len: 2.6, n: 3, vary: { pitch: 0.05, time: 0.05 },
  layers: [
    lay('pfeifen', 'Pfeifen', osc(900, { f2: 2400, glide: 0.62, vib: 0.02, vibF: 11 }), [env([[0, 0.05], [0.15, 0.7], [0.6, 1], [0.66, 0.003]])], { len: 0.66, gain: 0.35 }),
    lay('zischen', 'Zischen', noise('white'), [bp(2500, 6000, 1.2), env([[0, 0.05], [0.6, 0.5], [0.66, 0.003]])], { len: 0.66, gain: 0.7 }),
    lay('knall', 'Knall', pulse(0.006), [drive(3), dc()], { at: 0.7, len: 0.04, gain: 0.9 }),
    lay('donner', 'Donner', noise('pink'), [hp(60), lp(3000, 200), decay(0.3, 0.002), norm()], { at: 0.7, len: 1.2, gain: 0.8 }),
    lay('funken', 'Funken', grains({ n: 90, t0: 0.05, t1: 1.6, f0: 2500, f1: 9000, d0: 0.0015, d1: 0.005, q: 1.5, dens: 1.5 }), [], { at: 0.72, len: 1.7, gain: 0.35 }),
  ],
  master: [echo([[0.19, -9], [0.41, -14]], 2500), fade(0.2)],
}));
def('zischen', 'Zischen', 'explosion', ['Fass', 'Zündschnur', 'Gas', 'Warnung'], patch({
  len: 0.25, n: 3, vary: { pitch: 0.08, time: 0.04 },
  note: 'Nachbau von zischen (Sperrzone): Rauschen, Bandpass steigend 2,5 → 6 kHz, Lautstärke steigend, leises Knistern.',
  layers: [
    lay('zischen', 'Zischen', noise('white'), [hp(1800), bp(2500, 6000, 1.1), env([[0, 0.15], [0.2, 1], [0.232, 0.6], [0.243, 0.001]])], { len: 0.25, gain: 1 }),
    lay('knistern', 'Knistern', grains({ n: 6, t0: 0.01, t1: 0.21, f0: 3000, f1: 9000, d0: 0.001, d1: 0.002, q: 0.6, dens: 1 }), [], { len: 0.22, gain: 0.3 }),
  ],
  master: [fade(0.012)],
}), 'zischen');

// ---------------------------------------------------------------------------------------------------------------------------
// Einschläge: Zwillinge wie EINSCHLAG und querschlaeger
// ---------------------------------------------------------------------------------------------------------------------------
/** noiseHit aus shooter.js als Schicht: Rauschen, Filter, Abklingen, auf Spitze 1. */
const noiseHit = (id, name, len, { lpF, lp2 = 0, bpF, q = 1, hpF, attack = 0.001, tau, color = 'white' }, o = {}) => lay(id, name, noise(color), [
  ...(hpF ? [hp(hpF)] : []), ...(bpF ? [bp(bpF, 0, q)] : []), ...(lpF ? [lp(lpF, lp2)] : []), decay(tau, attack), norm(),
], { len, ...o });
const hitPatch = (len, n, layers) => patch({ len, n, vary: { pitch: 0.07, time: 0 }, layers, master: [fade(len * 0.5)] });

def('einschlag-beton', 'Einschlag Beton', 'einschlag', ['Kugel', 'Stein', 'Mauer', 'Splitter'], { ...hitPatch(0.2, 4, [
  lay('knall', 'Knall', click(0.0015), [], { len: 0.01, gain: 0.8 }),
  noiseHit('splitter', 'Splitter', 0.12, { bpF: 1800, q: 1.2, tau: 0.018 }, { gain: 0.8 }),
  lay('kruemel', 'Krümel', grains({ n: 5, t0: 0.02, t1: 0.14, f0: 3000, f1: 6000, d0: 0.003, d1: 0.003, q: 2.5 }), [], { len: 0.15, gain: 0.251 }),
]), seed: 2 }, 'einschlag.beton');
def('einschlag-metall', 'Einschlag Metall', 'einschlag', ['Kugel', 'Blech', 'Klingen', 'Pling'], hitPatch(0.25, 4, [
  lay('knall', 'Knall', click(0.0012), [], { len: 0.01, gain: 0.7 }),
  lay('klang', 'Klang', modal([[1680, 45, 1], [2470, 30, 0.6], [3511, 20, 0.4], [4922, 12, 0.25]]), [], { len: 0.25, gain: 1 }),
]), 'einschlag.metall');
def('einschlag-holz', 'Einschlag Holz', 'einschlag', ['Kugel', 'Brett', 'Splitter', 'dumpf'], hitPatch(0.15, 4, [
  lay('klang', 'Klang', modal([[420, 30, 1], [760, 18, 0.6]]), [], { len: 0.15, gain: 0.7 }),
  noiseHit('splitter', 'Splitter', 0.06, { bpF: 1200, q: 1.5, tau: 0.01 }, { gain: 0.9 }),
  lay('spaene', 'Späne', grains({ n: 4, t0: 0.01, t1: 0.09, f0: 1500, f1: 3500, d0: 0.002, d1: 0.005, q: 2.5 }), [], { len: 0.1, gain: 0.3 }),
]), 'einschlag.holz');
def('einschlag-sand', 'Einschlag Sand', 'einschlag', ['Kugel', 'Erde', 'Boden', 'weich'], hitPatch(0.15, 4, [
  noiseHit('sand', 'Sand', 0.15, { lpF: 1500, lp2: 500, attack: 0.003, tau: 0.05 }),
]), 'einschlag.sand');
def('einschlag-stoff', 'Einschlag Stoff', 'einschlag', ['Kugel', 'Sandsack', 'weich', 'dumpf'], hitPatch(0.1, 3, [
  noiseHit('stoff', 'Stoff', 0.1, { lpF: 900, tau: 0.025 }),
]), 'einschlag.stoff');
def('einschlag-koerper', 'Einschlag Körper', 'einschlag', ['Treffer', 'Fleisch', 'dumpf', 'Schlag'], hitPatch(0.12, 4, [
  noiseHit('dumpf', 'Dumpf', 0.12, { lpF: 500, tau: 0.03 }, { gain: 0.8 }),
  lay('schlag', 'Schlag', osc(140, { f2: 70 }), [decay(0.025, 0.002), fade(0.01), dc()], { len: 0.06, gain: 0.7 }),
]), 'einschlag.koerper');
def('querschlaeger', 'Querschläger', 'einschlag', ['Abpraller', 'Pfeifen', 'Kugel', 'Jaulen'], patch({
  len: 0.4, n: 4, vary: { pitch: 0.05, time: 0 },
  layers: [
    lay('knall', 'Knall', click(0.001), [], { len: 0.01, gain: 0.8 }),
    lay('klang', 'Klang', modal([[2700, 8, 1], [4100, 5, 0.5]]), [], { len: 0.06, gain: 0.6 }),
    lay('jaulen', 'Jaulen', osc(2030, { f2: 900, glide: 0.34, vib: 0.06, vibF: 35 }), [decay(0.12, 0.004)], { at: 0.012, len: 0.36, gain: 0.7 }),
  ],
  master: [fade(0.03)],
}), 'querschlaeger');

// ---------------------------------------------------------------------------------------------------------------------------
// Schritte: Zwillinge wie stepLayer, landung.stein, rutschen.stein
// ---------------------------------------------------------------------------------------------------------------------------
/** Tritt und Schleifen wie stepLayer (Stein, Metall, Holz). */
const stepLayers = (len) => [
  lay('tritt', 'Tritt', noise('white'), [lp(320, 110, 1), lp(600), decay(0.028, 0.002), norm()], { len: Math.min(len, 0.14), gain: 1 }),
  lay('schleifen', 'Schleifen', noise('white'), [bp(2200, 0, 1.2), decay(0.012, 0.002), norm()], { at: 0.008, len: 0.06, gain: 0.2 }),
];
const stepPatch = (len, extra = []) => patch({ len, n: 5, vary: { pitch: 0.08, time: 0 }, layers: [...stepLayers(len), ...extra], master: [fade(len * 0.3)] });
def('schritt-stein', 'Schritt Stein', 'schritt', ['Gehen', 'Beton', 'Pflaster', 'Fuß'], stepPatch(0.12), 'schritt.stein');
def('schritt-metall', 'Schritt Metall', 'schritt', ['Gehen', 'Blech', 'Gitter', 'Fuß'], { ...stepPatch(0.3, [
  lay('klang', 'Klang', modal([[210, 90, 1], [480, 60, 0.6], [1130, 40, 0.35], [2650, 20, 0.2]]), [], { at: 0.002, len: 0.298, gain: 0.5 }),
]), seed: 4 }, 'schritt.metall');
def('schritt-holz', 'Schritt Holz', 'schritt', ['Gehen', 'Dielen', 'Bretter', 'Fuß'], { ...stepPatch(0.18, [
  lay('klang', 'Klang', modal([[160, 45, 1], [390, 30, 0.5]]), [], { at: 0.002, len: 0.178, gain: 0.5 }),
  lay('klopfen', 'Klopfen', noise('white'), [bp(800, 0, 2), decay(0.01), norm()], { at: 0.003, len: 0.05, gain: 0.5 }),
]), seed: 6 }, 'schritt.holz');
def('schritt-sand', 'Schritt Sand', 'schritt', ['Gehen', 'Kies', 'Erde', 'Fuß', 'knirschen'], patch({
  len: 0.2, n: 5, vary: { pitch: 0.08, time: 0 },
  layers: [
    lay('rauschen', 'Rauschen', noise('white'), [bp(900, 400, 0.9), decay(0.06, 0.012), norm()], { len: 0.2, gain: 0.2 }),
    lay('koerner', 'Körner', grains({ n: 6, t0: 0.004, t1: 0.12, f0: 450, f1: 900, d0: 0.004, d1: 0.009, q: 0.9, dens: 1 }), [decay(0.06, 0.012)], { len: 0.14, gain: 1 }),
  ],
  master: [fade(0.02)],
}), 'schritt.sand');
def('landung', 'Landung', 'schritt', ['Sprung', 'Aufkommen', 'Stein', 'schwer'], patch({
  len: 0.24, n: 3, vary: { pitch: 0.07, time: 0 },
  layers: [
    ...stepLayers(0.24),
    lay('wucht', 'Wucht', osc(90, { f2: 45 }), [decay(0.05, 0.004), fade(0.02), dc()], { len: 0.14, gain: 0.9 }),
  ],
  master: [fade(0.02)],
}), 'landung.stein');
def('rutschen', 'Rutschen', 'schritt', ['Schlittern', 'Stein', 'Reiben', 'Bewegung'], patch({
  len: 0.75, n: 3, vary: { pitch: 0.08, time: 0 },
  layers: [
    lay('reiben', 'Reiben', noise('white'), [bp(2070, 1530, 0.9), norm()], { len: 0.75, gain: 1 }),
    lay('rumpeln', 'Rumpeln', noise('white'), [lp(260, 0, 0.707, 4), norm()], { len: 0.75, gain: 0.9 }),
  ],
  master: [flutter(90, 0.3), env([[0, 0.02], [0.03, 1], [0.5, 0.6], [0.68, 0.4], [0.75, 0.002]]), fade(0.03)],
}), 'rutschen.stein');

// ---------------------------------------------------------------------------------------------------------------------------
// Mechanik: Zwillinge (Pumpe, Verschluss, Nachladen, leer, Hülsen)
// ---------------------------------------------------------------------------------------------------------------------------
const mechVary = { pitch: 0.06, time: 0 };
def('pumpe', 'Pumpe', 'mechanik', ['Schrotflinte', 'Repetieren', 'Schlitten'], patch({
  len: 0.42, n: 3, vary: { pitch: 0.05, time: 0.08 },
  layers: [
    lay('schaben', 'Schaben', burst('bandpass', 1100, 0.06, { q: 1.5, vol: 0.35, attack: 0.004 }), [], { gain: 0.8, rep: rep(2, 0.17, 1.2) }),
    lay('klack', 'Klack', modal([[780, 18, 1], [1650, 10, 0.6], [2900, 6, 0.4]], 0.6), [], { at: 0.012, len: 0.13, gain: 0.8, rep: rep(2, 0.17, 1.2) }),
    lay('schlag', 'Schlag', tone(190, 0.03, { f2: 120, vol: 0.5, attack: 0.001 }), [], { at: 0.01, gain: 0.8, rep: rep(2, 0.17, 1.2) }),
  ],
  master: [fade(0.02)],
}), 'mech.pump');
const HEAVY_UP = modesOf(MECH.heavy, 1.04);
def('verschluss', 'Verschluss', 'mechanik', ['Repetierer', 'Kammer', 'Bolzen', 'schwer'], patch({
  len: 0.75, n: 3, vary: { pitch: 0.05, time: 0.08 },
  layers: [
    lay('auf', 'Auf', modal(MECH.heavy, 0.6), [], { at: 0, len: 0.15, gain: 0.8 }),
    lay('zurueck', 'Zurück', modal(MECH.heavy, 0.6), [], { at: 0.16, len: 0.15, gain: 0.6 }),
    lay('vor', 'Vor', modal(HEAVY_UP, 0.6), [], { at: 0.42, len: 0.15, gain: 0.7 }),
    lay('zu', 'Zu', modal(HEAVY_UP, 0.6), [], { at: 0.55, len: 0.15, gain: 1 }),
    lay('schaben', 'Schaben', burst('bandpass', 2000, 0.26, { q: 1.2, vol: 0.315, attack: 0.05 }), [], { at: 0.16 }),
  ],
  master: [fade(0.03)],
}), 'mech.bolt');
def('magazin-raus', 'Magazin raus', 'mechanik', ['Nachladen', 'Magazin', 'Klack'], patch({
  len: 0.18, n: 3, vary: mechVary,
  layers: [
    lay('klack', 'Klack', modal(MECH.bolt, 0.6), [], { len: 0.1, gain: 0.8 }),
    lay('schaben', 'Schaben', burst('bandpass', 1500, 0.08, { q: 1.5, vol: 0.5, attack: 0.002 }), [], { at: 0.004 }),
    lay('schlag', 'Schlag', tone(300, 0.025, { f2: 180, vol: 0.5, attack: 0.001 })),
  ],
  master: [fade(0.01)],
}), 'nachladen.raus');
def('magazin-rein', 'Magazin rein', 'mechanik', ['Nachladen', 'Magazin', 'Einrasten'], patch({
  len: 0.2, n: 3, vary: mechVary,
  layers: [
    lay('einschieben', 'Einschieben', noise('white'), [bp(1600, 0, 1.2), env([[0, 0.02], [0.055, 1], [0.06, 0.03]]), flutter(40, 0.35), norm()], { at: 0.01, len: 0.06, gain: 0.35 }),
    lay('klack', 'Klack', modal([[950, 14, 1], [2100, 9, 0.7], [3400, 5, 0.4]], 0.6), [], { at: 0.07, len: 0.1, gain: 1 }),
    lay('schlag', 'Schlag', tone(220, 0.035, { f2: 140, vol: 0.6, attack: 0.001 }), [], { at: 0.07 }),
  ],
  master: [fade(0.01)],
}), 'nachladen.rein');
def('verschluss-vor', 'Verschluss vor', 'mechanik', ['Nachladen', 'Durchladen', 'Bolzen'], patch({
  len: 0.22, n: 3, vary: mechVary,
  layers: [
    lay('auf', 'Auf', modal(MECH.bolt, 0.6), [], { len: 0.1, gain: 0.6 }),
    lay('zu', 'Zu', modal(modesOf(MECH.bolt, 0.97), 0.6), [], { at: 0.085, len: 0.1, gain: 1 }),
    lay('koerper', 'Körper', osc(160), [decay(0.015, 0.001), fade(0.01), dc()], { at: 0.085, len: 0.05, gain: 0.6 }),
  ],
  master: [fade(0.01)],
}), 'nachladen.verschluss');
def('leer', 'Leer', 'mechanik', ['Klicken', 'keine Munition', 'Abzug'], patch({
  len: 0.06, n: 2, vary: { pitch: 0.06, time: 0 },
  layers: [lay('klick', 'Klick', modal([[3135, 5, 1], [4940, 3, 0.5], [1330, 8, 0.4]], 0.6), [], { len: 0.06, gain: 1 })],
  master: [fade(0.005)],
}), 'leer');
const HUELSE = [[4200, 30, 1], [6100, 22, 0.7], [8700, 14, 0.4]];
def('huelse-stein', 'Hülse Stein', 'mechanik', ['Patrone', 'Klimpern', 'Boden'], patch({
  len: 0.3, n: 4, vary: { pitch: 0.07, time: 0.12 },
  layers: [lay('aufprall', 'Aufprall', modal(HUELSE, 0.6), [], { len: 0.21, gain: 1, rep: rep(3, 0.09, 0.5, 2 / 3) })],
  master: [fade(0.02)],
}), 'huelse.stein');
def('huelse-metall', 'Hülse Metall', 'mechanik', ['Patrone', 'Klimpern', 'Blech'], patch({
  len: 0.35, n: 4, vary: { pitch: 0.07, time: 0.12 },
  layers: [lay('aufprall', 'Aufprall', modal([...HUELSE, [1900, 60, 0.5]], 0.6), [], { len: 0.35, gain: 1, rep: rep(3, 0.09, 0.5, 2 / 3) })],
  master: [fade(0.02)],
}), 'huelse.metall');

// ---------------------------------------------------------------------------------------------------------------------------
// Oberfläche
// ---------------------------------------------------------------------------------------------------------------------------
const uiVary = { pitch: 0.03, time: 0.03 };
def('tick', 'Tick', 'ui', ['Klick', 'Auswahl', 'kurz', 'leise'], patch({
  len: 0.03, n: 3, vary: uiVary,
  layers: [lay('tick', 'Tick', modal([[3200, 3, 1], [5100, 2, 0.4]], 0.5), [hp(1200)], { len: 0.03 })],
  master: [fade(0.006)],
}));
def('ok', 'OK', 'ui', ['Bestätigen', 'Erfolg', 'aufwärts'], patch({
  n: 3, vary: uiVary,
  layers: [
    lay('ton1', 'Ton 1', tone(880, 0.09, { vol: 0.5, attack: 0.003 })),
    lay('ton2', 'Ton 2', tone(1320, 0.16, { vol: 0.5, attack: 0.003 }), [], { at: 0.07 }),
  ],
  master: [fade(0.01)],
}));
def('zurueck', 'Zurück', 'ui', ['Abbrechen', 'Verlassen', 'abwärts'], patch({
  n: 3, vary: uiVary,
  layers: [
    lay('ton1', 'Ton 1', tone(1320, 0.09, { vol: 0.5, attack: 0.003 })),
    lay('ton2', 'Ton 2', tone(880, 0.16, { vol: 0.5, attack: 0.003 }), [], { at: 0.07 }),
  ],
  master: [fade(0.01)],
}));
def('fehler', 'Fehler', 'ui', ['Warnung', 'nicht erlaubt', 'Summen', 'tief'], patch({
  n: 3, vary: uiVary,
  layers: [lay('summen', 'Summen', tone(233, 0.13, { wave: 'square', f2: 220, vol: 0.4, attack: 0.004 }), [lp(2400)], { rep: rep(2, 0.15, 0.85) })],
  master: [fade(0.01)],
}));
def('mitteilung', 'Mitteilung', 'ui', ['Hinweis', 'Nachricht', 'Glocke', 'freundlich'], patch({
  len: 1.1, n: 3, vary: uiVary,
  layers: [
    lay('ton1', 'Ton 1', modal([[1046, 150, 1], [2093, 80, 0.25], [3140, 40, 0.1]], 0.1), [], { len: 1.05, gain: 0.8 }),
    lay('ton2', 'Ton 2', modal([[1568, 160, 1], [3136, 80, 0.25], [4704, 40, 0.08]], 0.1), [], { at: 0.12, len: 0.95, gain: 0.9 }),
  ],
  master: [fade(0.1)],
}));
def('schalter', 'Schalter', 'ui', ['Umschalten', 'An', 'Aus', 'Kippschalter'], patch({
  len: 0.07, n: 3, vary: uiVary,
  layers: [
    lay('klick1', 'Klick 1', modal([[1900, 6, 1], [3600, 3, 0.5]], 0.6), [hp(600)], { len: 0.05, gain: 0.7 }),
    lay('klick2', 'Klick 2', modal([[2600, 5, 1], [4400, 3, 0.4]], 0.6), [hp(600)], { at: 0.028, len: 0.04, gain: 1 }),
  ],
  master: [fade(0.008)],
}));
def('taste', 'Taste', 'ui', ['Tastatur', 'Drücken', 'Knopf'], patch({
  len: 0.08, n: 4, vary: { pitch: 0.06, time: 0.04 },
  layers: [
    lay('anschlag', 'Anschlag', modal([[520, 9, 0.6], [1400, 6, 0.5], [3300, 3, 0.5]], 0.5), [], { len: 0.07, gain: 1 }),
    lay('rascheln', 'Rascheln', noise('white'), [hp(3000), decay(0.006)], { len: 0.03, gain: 0.25 }),
  ],
  master: [fade(0.008)],
}));
def('zeigen', 'Zeigen', 'ui', ['Darüberfahren', 'Hover', 'leise', 'Blip'], patch({
  n: 3, vary: uiVary,
  layers: [lay('blip', 'Blip', tone(2200, 0.035, { f2: 2400, vol: 0.4, attack: 0.002 }))],
  master: [fade(0.006)],
}));
def('oeffnen', 'Öffnen', 'ui', ['Fenster', 'Menü', 'aufwärts', 'Wisch'], patch({
  len: 0.2, n: 3, vary: uiVary,
  layers: [
    lay('wisch', 'Wisch', noise('pink'), [bp(700, 3000, 1.4), env([[0, 0.05], [0.12, 1], [0.19, 0.003]]), norm()], { len: 0.2, gain: 0.3 }),
    lay('ton', 'Ton', osc(520, { f2: 1040 }), [env([[0, 0.02], [0.03, 1], [0.18, 0.003]])], { len: 0.19, gain: 0.5 }),
  ],
  master: [fade(0.015)],
}));
def('schliessen', 'Schließen', 'ui', ['Fenster', 'Menü', 'abwärts', 'Wisch'], patch({
  len: 0.22, n: 3, vary: uiVary,
  layers: [
    lay('wisch', 'Wisch', noise('pink'), [bp(3000, 700, 1.4), env([[0, 0.05], [0.06, 1], [0.17, 0.003]]), norm()], { len: 0.18, gain: 0.3 }),
    lay('ton', 'Ton', osc(1040, { f2: 520 }), [env([[0, 0.02], [0.03, 1], [0.16, 0.003]])], { len: 0.17, gain: 0.5 }),
    lay('klick', 'Klick', modal([[1800, 5, 1], [3000, 3, 0.4]], 0.4), [], { at: 0.165, len: 0.04, gain: 0.5 }),
  ],
  master: [fade(0.012)],
}));

// ---------------------------------------------------------------------------------------------------------------------------
// Signale
// ---------------------------------------------------------------------------------------------------------------------------
const midi = (m) => Math.round(440 * 2 ** ((m - 69) / 12) * 100) / 100;
/** Tonfolge mit Dreieck und Oktave: notes = [[MIDI, Einsatz s, Dauer s]] */
const melody = (notes, { wave = 'triangle', vol = 0.5, oct = 0.3, attack = 0.008 } = {}) => notes.flatMap(([m, at, dur], i) => [
  lay(`n${i + 1}`, `Ton ${i + 1}`, tone(midi(m), dur, { wave, vol, attack }), [], { at }),
  ...(oct ? [lay(`o${i + 1}`, `Oktave ${i + 1}`, tone(midi(m) * 2, dur * 0.6, { vol: vol * oct, attack }), [], { at })] : []),
]);
def('sieg', 'Sieg', 'signal', ['Gewonnen', 'Fanfare', 'Erfolg', 'Dur'], patch({
  n: 2, vary: { pitch: 0.015, time: 0.02 },
  layers: melody([[72, 0, 0.22], [76, 0.12, 0.22], [79, 0.24, 0.22], [84, 0.38, 0.8]]),
  master: [fade(0.05)],
}));
def('niederlage', 'Niederlage', 'signal', ['Verloren', 'traurig', 'abwärts', 'Moll'], patch({
  n: 2, vary: { pitch: 0.015, time: 0.02 },
  layers: melody([[67, 0, 0.3], [65, 0.22, 0.3], [63, 0.44, 0.3], [60, 0.68, 0.9]], { oct: 0.2 }),
  master: [lp(3000), fade(0.06)],
}));
def('stufe', 'Stufe', 'signal', ['Aufstieg', 'Level', 'Glocke', 'hell'], patch({
  len: 1.3, n: 2, vary: { pitch: 0.015, time: 0.02 },
  layers: [74, 81, 86].map((m, i) => lay(`glocke${i + 1}`, `Glocke ${i + 1}`, modal([[midi(m), 220, 1], [midi(m) * 2.76, 90, 0.3], [midi(m) * 5.4, 40, 0.12]], 0.15), [], { at: i * 0.1, len: 1.1, gain: 0.7 + 0.15 * i })),
  master: [fade(0.12)],
}));
def('muenze', 'Münze', 'signal', ['Geld', 'Belohnung', 'Pling', 'Gold'], patch({
  len: 0.7, n: 3, vary: { pitch: 0.03, time: 0.03 },
  layers: [
    lay('pling1', 'Pling 1', osc(1976, { fm: 1.2, fmRatio: 3.5, fmTau: 0.03 }), [decay(0.07, 0.001), fade(0.02)], { len: 0.12, gain: 0.6 }),
    lay('pling2', 'Pling 2', osc(2637, { fm: 1.4, fmRatio: 3.5, fmTau: 0.05 }), [decay(0.16, 0.001), fade(0.05)], { at: 0.08, len: 0.6, gain: 0.8 }),
    lay('glanz', 'Glanz', modal([[5274, 60, 1], [7900, 30, 0.5]]), [], { at: 0.08, len: 0.45, gain: 0.25 }),
  ],
  master: [fade(0.04)],
}));
def('verstaerkung', 'Verstärkung', 'signal', ['Power-up', 'Aufladen', 'Bonus', 'aufwärts'], patch({
  len: 0.75, n: 3, vary: { pitch: 0.03, time: 0.04 },
  layers: [
    lay('anstieg', 'Anstieg', osc(330, { wave: 'triangle', f2: 1320, glide: 0.55, vib: 0.03, vibF: 14 }), [env([[0, 0.05], [0.05, 0.8], [0.55, 1], [0.72, 0.003]])], { len: 0.72, gain: 0.6 }),
    lay('glitzern', 'Glitzern', osc(1320, { f2: 5280, glide: 0.55 }), [trem(18, 0.9), env([[0, 0.01], [0.5, 0.6], [0.72, 0.003]])], { len: 0.72, gain: 0.6 }),
  ],
  master: [chorus({ rate: 1.2, depth: 0.002, delay: 0.01, mix: 0.4 }), fade(0.04)],
}));
def('alarm', 'Alarm', 'signal', ['Warnung', 'Sirene', 'Gefahr', 'dringend'], patch({
  len: 1.05, n: 2, vary: { pitch: 0.02, time: 0.02 },
  layers: [
    lay('hoch', 'Hoch', tone(988, 0.14, { wave: 'square', vol: 0.4, attack: 0.004 }), [], { rep: rep(3, 0.32, 1) }),
    lay('tief', 'Tief', tone(740, 0.14, { wave: 'square', vol: 0.4, attack: 0.004 }), [], { at: 0.16, rep: rep(3, 0.32, 1) }),
  ],
  master: [bp(1400, 0, 0.7), fade(0.03)],
}));

// ---------------------------------------------------------------------------------------------------------------------------
// Retro (Spielkonsole: Rechteck, Puls, Bitbrecher)
// ---------------------------------------------------------------------------------------------------------------------------
const retroVary = { pitch: 0.04, time: 0.03 };
def('retro-sprung', 'Sprung', 'retro', ['Hüpfen', '8 Bit', 'Konsole', 'aufwärts'], patch({
  len: 0.24, n: 3, vary: retroVary, peak: 0.82,
  layers: [lay('sprung', 'Sprung', osc(280, { wave: 'pulse', duty: 0.3, f2: 760, glide: 0.16 }), [adsr(0.002, 0.25, 0.4, 0.04)], { len: 0.22, gain: 0.8 })],
  master: [fade(0.02)],
}));
def('retro-laser', 'Laser', 'retro', ['Schuss', '8 Bit', 'Pew', 'Konsole'], patch({
  len: 0.2, n: 3, vary: retroVary,
  layers: [lay('laser', 'Laser', osc(1500, { wave: 'pulse', duty: 0.25, f2: 180, glide: 0.16 }), [decay(0.07, 0.001), fade(0.02)], { len: 0.19, gain: 0.8 })],
  master: [fade(0.01)],
}));
def('retro-explosion', 'Explosion', 'retro', ['8 Bit', 'Krach', 'Konsole', 'Rauschen'], patch({
  len: 0.8, n: 3, vary: retroVary,
  layers: [lay('krach', 'Krach', noise('white', 0.08), [lp(4000, 300), decay(0.2, 0.002), crush(5, 3)], { len: 0.78, gain: 1 })],
  master: [fade(0.05)],
}));
def('retro-muenze', 'Münze', 'retro', ['Geld', '8 Bit', 'Konsole', 'Pling'], patch({
  len: 0.42, n: 3, vary: retroVary, peak: 0.5,
  layers: [
    lay('ton1', 'Ton 1', osc(988, { wave: 'square' }), [fade(0.004)], { len: 0.075, gain: 0.5 }),
    lay('ton2', 'Ton 2', osc(1319, { wave: 'square' }), [adsr(0.001, 0.3, 0.3, 0.05)], { at: 0.075, len: 0.33, gain: 0.5 }),
  ],
  master: [fade(0.02)],
}));
def('retro-treffer', 'Treffer', 'retro', ['Schaden', '8 Bit', 'Konsole', 'Autsch'], patch({
  len: 0.22, n: 3, vary: retroVary,
  layers: [
    lay('rauschen', 'Rauschen', noise('white', 0.2), [decay(0.04, 0.001), crush(6, 2)], { len: 0.2, gain: 0.7 }),
    lay('ton', 'Ton', osc(420, { wave: 'square', f2: 90, glide: 0.15 }), [decay(0.05, 0.001), fade(0.02)], { len: 0.2, gain: 0.5 }),
  ],
  master: [fade(0.02)],
}));
def('retro-verstaerkung', 'Verstärkung', 'retro', ['Power-up', '8 Bit', 'Konsole', 'Arpeggio'], patch({
  len: 0.6, n: 3, vary: retroVary, peak: 0.62,
  layers: [lay('anstieg', 'Anstieg', osc(330, { wave: 'square', f2: 1320, glide: 0.5 }), [trem(22, 0.85, 'square'), adsr(0.002, 1.2, 0.6, 0.08)], { len: 0.58, gain: 0.6 })],
  master: [fade(0.03)],
}));
def('retro-piep', 'Piep', 'retro', ['Signal', '8 Bit', 'Konsole', 'kurz'], patch({
  len: 0.12, n: 3, vary: retroVary, peak: 0.4,
  layers: [lay('piep', 'Piep', osc(1000, { wave: 'square' }), [adsr(0.002, 0.2, 0.7, 0.02)], { len: 0.11, gain: 0.6 })],
  master: [fade(0.01)],
}));
def('retro-spielende', 'Spielende', 'retro', ['Game over', '8 Bit', 'Konsole', 'abwärts', 'traurig'], patch({
  len: 1.3, n: 2, vary: { pitch: 0.02, time: 0.02 }, peak: 0.7,
  layers: [
    lay('fall', 'Fall', osc(440, { wave: 'square', f2: 110, glide: 1.0, vib: 0.025, vibF: 7 }), [adsr(0.005, 3, 0.7, 0.2)], { len: 1.2, gain: 0.5 }),
    lay('schluss', 'Schluss', noise('white', 0.05), [decay(0.12, 0.002), crush(4, 2)], { at: 1.0, len: 0.25, gain: 0.5 }),
  ],
  master: [fade(0.06)],
}));

// ---------------------------------------------------------------------------------------------------------------------------
// Natur
// ---------------------------------------------------------------------------------------------------------------------------
def('windstoss', 'Windstoß', 'natur', ['Wind', 'Böe', 'Wetter', 'draußen'], patch({
  len: 1.8, n: 3, vary: { pitch: 0.08, time: 0.08 },
  layers: [
    lay('wind', 'Wind', noise('pink'), [bp(450, 1100, 1.4), bp(500, 1000, 0.9), flutter(3, 0.35), env([[0, 0.01], [0.7, 1], [1.75, 0.002]])], { len: 1.8, gain: 1 }),
    lay('pfeifen', 'Pfeifen', noise('white'), [bp(1600, 2300, 8), env([[0, 0.005], [0.8, 1], [1.6, 0.002]])], { len: 1.7, gain: 0.25 }),
  ],
  master: [fade(0.1)],
}));
def('tropfen', 'Tropfen', 'natur', ['Wasser', 'Plopp', 'Höhle', 'Regen'], patch({
  len: 0.3, n: 4, vary: { pitch: 0.12, time: 0.05 },
  layers: [
    lay('plopp', 'Plopp', osc(950, { f2: 2300, glide: 0.035 }), [decay(0.025, 0.0008), fade(0.01)], { len: 0.12, gain: 1 }),
    lay('nachklang', 'Nachklang', osc(1700, { f2: 2600, glide: 0.02 }), [decay(0.015, 0.0008), fade(0.01)], { at: 0.09, len: 0.07, gain: 0.25 }),
  ],
  master: [echo([[0.11, -16], [0.19, -22]], 3000), fade(0.03)],
}));
def('knistern', 'Knistern', 'natur', ['Feuer', 'Lagerfeuer', 'Holz', 'Glut'], patch({
  len: 1.6, n: 3, vary: { pitch: 0.06, time: 0.06 },
  layers: [
    lay('funken', 'Funken', grains({ n: 70, t0: 0, t1: 1.5, f0: 1500, f1: 7000, d0: 0.001, d1: 0.004, q: 1, dens: 1 }), [], { len: 1.55, gain: 0.9 }),
    lay('knacken', 'Knacken', grains({ n: 10, t0: 0.05, t1: 1.4, f0: 600, f1: 2000, d0: 0.003, d1: 0.008, q: 2, dens: 1 }), [], { len: 1.45, gain: 1 }),
    lay('glut', 'Glut', noise('brown'), [lp(500), flutter(8, 0.5), norm()], { len: 1.6, gain: 0.15 }),
  ],
  master: [fade(0.15, 0.05)],
}));
def('donner', 'Donner', 'natur', ['Gewitter', 'Grollen', 'Wetter', 'tief', 'lang'], patch({
  len: 4, n: 3, vary: { pitch: 0.06, time: 0.08 },
  layers: [
    lay('schlag', 'Schlag', noise('pink'), [lp(4000, 600), decay(0.12, 0.004), norm()], { len: 0.5, gain: 0.7 }),
    lay('grollen', 'Grollen', noise('brown'), [lp(900, 70), flutter(5, 0.6), env([[0, 0.05], [0.08, 1], [0.5, 0.45], [1.0, 0.8], [1.8, 0.3], [3.9, 0.002]]), norm()], { len: 3.95, gain: 1 }),
    lay('tiefe', 'Tiefe', osc(42, { f2: 30 }), [env([[0, 0.01], [0.1, 1], [1.2, 0.3], [2.5, 0.003]]), dc()], { len: 2.5, gain: 0.35 }),
  ],
  master: [fade(0.3)],
}));

// ---------------------------------------------------------------------------------------------------------------------------
// Bewegung: Wusch, Tür; Zwillinge messer.schwung, stoff
// ---------------------------------------------------------------------------------------------------------------------------
def('wusch', 'Wusch', 'bewegung', ['Schwung', 'Vorbeiflug', 'Luft', 'schnell'], patch({
  len: 0.42, n: 3, vary: { pitch: 0.08, time: 0.08 },
  layers: [
    lay('luft', 'Luft', noise('pink'), [bp(450, 2200, 1.6, 4), env([[0, 0.01], [0.17, 1], [0.4, 0.002]])], { len: 0.42, gain: 1 }),
    lay('rauschen', 'Rauschen', noise('white'), [bp(3500, 5000, 1, 4), env([[0, 0.01], [0.17, 1], [0.36, 0.002]])], { len: 0.38, gain: 0.08 }),
  ],
  master: [fade(0.02)],
}));
def('messerschwung', 'Messerschwung', 'bewegung', ['Klinge', 'Hieb', 'Wusch', 'Messer'], patch({
  len: 0.16, n: 3, seed: 4, vary: { pitch: 0.08, time: 0 },
  note: 'Nachbau von messer.schwung (Sperrzone): Rauschen, Bandpass 1,2 → 3,2 kHz, Hüllkurve mit Spitze nach 40 ms.',
  layers: [lay('klinge', 'Klinge', noise('white'), [bp(1200, 3200, 1.2), env([[0, 0.02], [0.04, 1], [0.16, 0.003]])], { len: 0.16 })],
  master: [fade(0.03)],
}), 'messer.schwung');
def('stoff', 'Stoff', 'bewegung', ['Kleidung', 'Rascheln', 'Bewegung', 'Reiben'], patch({
  len: 0.26, n: 3, vary: { pitch: 0.1, time: 0 },
  note: 'Nachbau von stoff (Sperrzone): Rauschen im Band um 1,1 kHz, Anstieg 50 ms, Abfall 200 ms, unruhiges Reiben.',
  layers: [lay('rascheln', 'Rascheln', noise('white'), [bp(1100, 0, 0.7), env([[0, 0.02], [0.05, 1], [0.25, 0.03]]), flutter(32, 0.35), norm()], { len: 0.25 })],
  master: [fade(0.02)],
}), 'stoff');
def('tuer', 'Tür', 'bewegung', ['Knarren', 'Zuschlagen', 'Holz', 'Haus'], patch({
  len: 1.0, n: 3, vary: { pitch: 0.05, time: 0.06 },
  layers: [
    lay('knarren', 'Knarren', osc(170, { wave: 'sawtooth', f2: 240, glide: 0.4, vib: 0.06, vibF: 9 }), [bp(1100, 0, 3), flutter(25, 0.6), env([[0, 0.02], [0.1, 1], [0.38, 0.7], [0.45, 0.003]])], { len: 0.45, gain: 3 }),
    lay('schlag', 'Schlag', noise('pink'), [lp(700), decay(0.05, 0.001), norm()], { at: 0.48, len: 0.25, gain: 0.7 }),
    lay('holz', 'Holz', modal([[105, 90, 1], [233, 60, 0.6], [517, 35, 0.35], [1210, 15, 0.2]], 0.3), [], { at: 0.48, len: 0.5, gain: 0.55 }),
    lay('rahmen', 'Rahmen', modal([[1450, 12, 1], [2900, 6, 0.4]], 0.4), [], { at: 0.485, len: 0.08, gain: 0.25 }),
  ],
  master: [fade(0.05)],
}));

// ---------------------------------------------------------------------------------------------------------------------------
// Sonstiges: Zwillinge zustand.herz, zustand.piepen
// ---------------------------------------------------------------------------------------------------------------------------
def('herzschlag', 'Herzschlag', 'sonst', ['Herz', 'Puls', 'Spannung', 'tief'], patch({
  len: 0.5, n: 3, seed: 2, vary: { pitch: 0.14, time: 0.05 },
  note: 'Nachbau von zustand.herz (Sperrzone): Doppelschlag, dumpfer Sinus 55 → 38 Hz und tiefes Rauschen.',
  layers: [
    lay('schlag', 'Schlag', osc(55, { f2: 38, glide: 0.12 }), [env([[0, 1], [0.11, 1], [0.125, 0.001]]), decay(0.05, 0.008), fade(0.03), dc()], { len: 0.22, gain: 1, rep: rep(2, 0.145, 0.6) }),
    noiseHit('dumpf', 'Dumpf', 0.12, { lpF: 160, attack: 0.006, tau: 0.03 }, { gain: 0.35, rep: rep(2, 0.145, 0.6) }),
  ],
  master: [fade(0.05)],
}), 'zustand.herz');
def('ohrenpfeifen', 'Ohrenpfeifen', 'sonst', ['Tinnitus', 'Betäubung', 'Piepen', 'hoch', 'lang'], patch({
  len: 5, n: 2, vary: { pitch: 0.007, time: 0 }, peak: 0.35,
  note: 'Nachbau von zustand.piepen (Sperrzone): Sinus 4,2 kHz, klingt über 5 s aus.',
  layers: [lay('piepen', 'Piepen', osc(4200), [decay(1.5, 0.03), fade(1.2)], { len: 5 })],
}), 'zustand.piepen');

export const PRESETS = PRESETS_RAW;
/** Rezept der Sperrzone → id des Werksklangs, der ihm nachgebaut ist */
export const TWINS = Object.fromEntries(PRESETS.filter((p) => p.twin).map((p) => [p.twin, p.id]));

// ---------------------------------------------------------------------------------------------------------------------------
// Zufallsgeneratoren
// ---------------------------------------------------------------------------------------------------------------------------
/** Hilfen für Zufall in Bereichen. */
const rr = (rnd) => ({
  u: (a, b) => a + (b - a) * rnd(),
  log: (a, b) => a * (b / a) ** rnd(),
  int: (a, b) => Math.min(b, a + Math.floor((b - a + 1) * rnd())),
  pick: (list) => list[Math.min(list.length - 1, Math.floor(list.length * rnd()))],
  chance: (p) => rnd() < p,
  jit: (x, amt = 0.1) => x * (1 + amt * (2 * rnd() - 1)),
});
const lerp = (a, b, t) => a + (b - a) * t;
const round = (x, d = 4) => Math.round(x * 10 ** d) / 10 ** d;

/** Patch eines Generators fertig machen: Name, Rubrik, Kennung, Saat. */
function finish(g, p, rnd, label = '') {
  const seed = Math.floor(rnd() * 4294967295) >>> 0;
  return normalize({ ...p, name: `${label || g.name} ${String(seed % 1000).padStart(3, '0')}`, cat: g.cat, gen: g.id, seed, note: p.note || `Zufall aus dem Generator „${g.name}“.` });
}

const GEN = [];
const gen = (id, name, cat, hint, build) => {
  const g = { id, name, cat, hint };
  g.make = (rnd = Math.random) => build(rr(rnd), rnd, g);
  GEN.push(g);
};

gen('schuss', 'Schuss', 'waffe', 'Feuerwaffe von der Pistole bis zum Scharfschützengewehr, mit oder ohne Mechanik.', (R, rnd, g) => {
  const t = rnd(), shotgun = R.chance(0.18), A = SCHUSS.pistol, B = SCHUSS.sniper;
  const P = {};
  for (const k of ['T', 'crack', 'f', 'body', 'drive', 'cut0', 'cut1', 'noise', 'tauHi']) P[k] = R.jit(lerp(A[k], B[k], t), 0.12);
  if (shotgun) Object.assign(P, { T: R.u(0.005, 0.007), f: R.u(95, 125), body: R.u(0.13, 0.18), cut0: R.u(4000, 5000), cut1: R.u(260, 340), noise: R.u(0.32, 0.44), drive: R.u(3, 3.8) });
  P.f2 = P.f * R.u(0.33, 0.42);
  P.tauLo = P.noise * R.u(0.26, 0.32);
  P.sub = lerp(0.2, 0.5, t) * R.u(0.8, 1.2);
  P.mech = shotgun || R.chance(0.35) ? null : R.pick(['bolt', 'heavy', 'slide']);
  P.mechAt = [R.u(0.02, 0.045), 0];
  P.mechAt[1] = P.mechAt[0] + R.u(0.025, 0.05);
  const tl = shotgun ? 1 : t;                                       // Rauschfahne wächst mit dem Kaliber (wie in SCHUSS)
  P.mix = { body: lerp(0.6, 0.32, Math.min(1, t * 3)) * R.u(0.85, 1.15), sub: 1, lo: lerp(1.2, 4, tl) * R.u(0.85, 1.15), hi: lerp(2.5, 8, tl) * R.u(0.85, 1.15) };
  return finish(g, shotPatch(P), rnd, shotgun ? 'Flinte' : t < 0.33 ? 'Schuss leicht' : t < 0.66 ? 'Schuss' : 'Schuss schwer');
});

gen('explosion', 'Explosion', 'explosion', 'Explosion nah oder fern: Druckstoß, Körper, Rauschen und Trümmer.', (R, rnd, g) => {
  const fern = R.chance(0.3), f = R.u(50, 95);
  const p = boomPatch({ fern, T: R.u(0.008, 0.02), f, f2: f * R.u(0.35, 0.45), sub: R.u(32, 45), cut: fern ? R.u(450, 800) : R.u(1600, 3500), tau: fern ? R.u(0.5, 0.9) : R.u(0.25, 0.55), grainsN: R.int(20, 100), len: fern ? R.u(2.1, 2.8) : R.u(1.5, 2.4) });
  return finish(g, p, rnd, fern ? 'Explosion fern' : 'Explosion');
});

gen('einschlag', 'Einschlag', 'einschlag', 'Kugel trifft Beton, Metall, Holz, Sand oder Körper.', (R, rnd, g) => {
  const kind = R.pick(['beton', 'metall', 'holz', 'sand', 'koerper']);
  const fk = R.u(0.85, 1.15);
  let p, label;
  if (kind === 'beton') {
    label = 'Einschlag Beton';
    p = hitPatch(R.u(0.17, 0.26), 4, [
      lay('knall', 'Knall', click(R.u(0.001, 0.002)), [], { len: 0.01, gain: R.u(0.6, 0.9) }),
      noiseHit('splitter', 'Splitter', 0.12, { bpF: R.u(1300, 2600), q: R.u(0.9, 1.6), tau: R.u(0.012, 0.025) }, { gain: 0.8 }),
      lay('kruemel', 'Krümel', grains({ n: R.int(3, 12), t0: 0.02, t1: R.u(0.1, 0.16), f0: R.u(2500, 3500), f1: R.u(5000, 8000), d0: 0.002, d1: 0.004, q: 2.5 }), [], { len: 0.17, gain: R.u(0.15, 0.35) }),
    ]);
  } else if (kind === 'metall') {
    label = 'Einschlag Metall';
    const f = R.u(1200, 2800), r = [1, R.u(1.35, 1.6), R.u(1.95, 2.25), R.u(2.7, 3.1)];
    p = hitPatch(R.u(0.2, 0.4), 4, [
      lay('knall', 'Knall', click(0.0012), [], { len: 0.01, gain: R.u(0.5, 0.9) }),
      lay('klang', 'Klang', modal(r.map((k, i) => [round(f * k, 1), round(R.u(30, 70) / (1 + i * 0.5), 1), [1, 0.6, 0.4, 0.25][i]])), [], { len: 0.4, gain: 1 }),
    ]);
  } else if (kind === 'holz') {
    label = 'Einschlag Holz';
    p = hitPatch(R.u(0.13, 0.2), 4, [
      lay('klang', 'Klang', modal([[round(420 * fk), 30, 1], [round(760 * fk * R.u(0.95, 1.05)), 18, 0.6]]), [], { len: 0.2, gain: 0.7 }),
      noiseHit('splitter', 'Splitter', 0.06, { bpF: R.u(900, 1600), q: 1.5, tau: R.u(0.007, 0.014) }, { gain: 0.9 }),
      lay('spaene', 'Späne', grains({ n: R.int(2, 7), t0: 0.01, t1: 0.09, f0: 1500, f1: 3500, d0: 0.002, d1: 0.005, q: 2.5 }), [], { len: 0.1, gain: 0.3 }),
    ]);
  } else if (kind === 'sand') {
    label = 'Einschlag Sand';
    p = hitPatch(R.u(0.13, 0.22), 4, [noiseHit('sand', 'Sand', 0.15, { lpF: R.u(1100, 2200), lp2: R.u(350, 700), attack: 0.003, tau: R.u(0.035, 0.06) }),
      lay('koerner', 'Körner', grains({ n: R.int(4, 14), t0: 0.005, t1: 0.1, f0: 800, f1: 2500, d0: 0.002, d1: 0.006, q: 1.2 }), [], { len: 0.11, gain: R.u(0.1, 0.3) })]);
  } else {
    label = 'Einschlag Körper';
    p = hitPatch(R.u(0.11, 0.16), 4, [
      noiseHit('dumpf', 'Dumpf', 0.12, { lpF: R.u(350, 700), tau: R.u(0.02, 0.04) }, { gain: 0.8 }),
      lay('schlag', 'Schlag', osc(round(R.u(110, 170)), { f2: round(R.u(55, 80)) }), [decay(R.u(0.018, 0.032), 0.002), fade(0.01), dc()], { len: 0.06, gain: R.u(0.5, 0.9) }),
    ]);
  }
  return finish(g, p, rnd, label);
});

gen('schritt', 'Schritt', 'schritt', 'Schritt auf Stein, Metall, Holz oder Sand.', (R, rnd, g) => {
  const kind = R.pick(['stein', 'metall', 'holz', 'sand']), fk = R.u(0.85, 1.2);
  let p;
  if (kind === 'sand') {
    const len = R.u(0.2, 0.28);
    p = patch({
      len, n: 5, vary: { pitch: 0.08, time: 0 },
      layers: [
        lay('rauschen', 'Rauschen', noise('white'), [bp(round(900 * fk), round(400 * fk), 0.9), decay(R.u(0.04, 0.07), 0.012), norm()], { len: len - 0.01, gain: R.u(0.15, 0.3) }),
        lay('koerner', 'Körner', grains({ n: R.int(4, 10), t0: 0.004, t1: R.u(0.09, 0.14), f0: round(450 * fk), f1: round(1000 * fk), d0: 0.004, d1: 0.009, q: 0.9 }), [decay(0.06, 0.012)], { len: 0.15, gain: 1 }),
      ],
      master: [fade(0.015)],
    });
  } else {
    const len = kind === 'stein' ? R.u(0.11, 0.16) : kind === 'metall' ? R.u(0.25, 0.35) : R.u(0.16, 0.22);
    const extra = kind === 'metall'
      ? [lay('klang', 'Klang', modal(modesOf([[210, 90, 1], [480, 60, 0.6], [1130, 40, 0.35], [2650, 20, 0.2]], fk)), [], { at: 0.002, len, gain: R.u(0.35, 0.6) })]
      : kind === 'holz'
        ? [lay('klang', 'Klang', modal(modesOf([[160, 45, 1], [390, 30, 0.5]], fk)), [], { at: 0.002, len, gain: R.u(0.35, 0.6) }),
          lay('klopfen', 'Klopfen', noise('white'), [bp(round(800 * fk), 0, 2), decay(0.01), norm()], { at: 0.003, len: 0.05, gain: 0.5 })]
        : [];
    p = stepPatch(len, extra);
    p.layers[0].fx[0] = lp(round(320 * fk), round(110 * fk), 1);
    p.layers[1].gain = R.u(0.12, 0.3);
  }
  return finish(g, p, rnd, `Schritt ${{ stein: 'Stein', metall: 'Metall', holz: 'Holz', sand: 'Sand' }[kind]}`);
});

gen('mechanik', 'Mechanik', 'mechanik', 'Klacken, Einrasten und Schaben von Verschluss, Magazin oder Hebel.', (R, rnd, g) => {
  const f = R.u(700, 2600), modes = [[round(f), round(R.u(6, 16), 1), 1], [round(f * R.u(1.6, 1.9)), round(R.u(4, 10), 1), R.u(0.5, 0.8)], [round(f * R.u(2.5, 2.9)), round(R.u(3, 6), 1), R.u(0.3, 0.5)], [round(f * R.u(0.3, 0.5)), round(R.u(8, 20), 1), R.u(0.3, 0.8)]];
  const hits = R.int(1, 3), gap = R.u(0.06, 0.18), len = 0.06 + (hits - 1) * gap + R.u(0.08, 0.14);
  const layers = [
    lay('klack', 'Klack', modal(modes, R.u(0.4, 0.8)), [], { len: 0.12, gain: 1, rep: rep(hits, gap, R.u(0.6, 1.2)) }),
  ];
  if (R.chance(0.6)) layers.push(lay('schaben', 'Schaben', burst('bandpass', round(R.u(900, 2500)), round(R.u(0.04, 0.12), 3), { q: R.u(1, 2), vol: R.u(0.2, 0.5), attack: R.u(0.002, 0.03) }), [], { at: R.u(0, 0.02) }));
  if (R.chance(0.6)) layers.push(lay('schlag', 'Schlag', tone(round(R.u(150, 320)), R.u(0.02, 0.04), { f2: round(R.u(90, 150)), vol: R.u(0.3, 0.6), attack: 0.001 }), [], { at: R.u(0, 0.01), rep: rep(hits, gap, 0.8) }));
  return finish(g, patch({ len, n: 3, vary: { pitch: 0.06, time: 0.05 }, layers, master: [fade(0.012)] }), rnd);
});

gen('klick', 'Klick', 'ui', 'Kurzer, heller Klick für Knöpfe, Auswahl und Tasten.', (R, rnd, g) => {
  const f = R.u(1500, 5000), dbl = R.chance(0.3);
  const modes = [[round(f), round(R.u(2, 7), 1), 1], [round(f * R.u(1.4, 2.2)), round(R.u(1.5, 4), 1), R.u(0.2, 0.6)]];
  const layers = [lay('klick', 'Klick', modal(modes, R.u(0.3, 0.7)), [hp(round(R.u(500, 1500)))], { len: Math.max(0.025, modalLen(modes)), gain: 1, rep: rep(dbl ? 2 : 1, R.u(0.02, 0.035), R.u(0.6, 1.1)) })];
  if (R.chance(0.4)) { const m = [[round(R.u(400, 900)), round(R.u(4, 9), 1), 1]]; layers.push(lay('koerper', 'Körper', modal(m), [], { len: modalLen(m), gain: R.u(0.2, 0.5) })); }
  return finish(g, patch({ n: 3, vary: { pitch: 0.04, time: 0.03 }, layers, master: [fade(0.012)] }), rnd);
});

gen('signal', 'Signal', 'signal', 'Kurze Tonfolge: aufwärts für Erfolg, abwärts für Misserfolg.', (R, rnd, g) => {
  const up = R.chance(0.65), scale = up ? [0, 4, 7, 12, 16, 19, 24] : [0, 3, 7, 12, 15, 19, 24], n = R.int(2, 5), base = R.int(67, 79), dt = R.u(0.08, 0.16);
  const steps = [];
  for (let i = 0; i < n; i++) steps.push(scale[Math.min(scale.length - 1, i + (R.chance(0.3) ? 1 : 0))]);
  const notes = (up ? steps : steps.reverse()).map((s, i) => [base + s - (up ? 0 : 7), i * dt, i === n - 1 ? R.u(0.4, 0.8) : dt * 1.8]);
  return finish(g, patch({ n: 2, vary: { pitch: 0.015, time: 0.02 }, layers: melody(notes, { wave: R.pick(['triangle', 'sine', 'triangle']), oct: R.u(0.1, 0.35) }), master: [fade(0.05)] }), rnd, up ? 'Signal' : 'Signal abwärts');
});

gen('muenze', 'Münze', 'retro', 'Zwei schnelle Rechtecktöne nach oben – Münze, Edelstein, Belohnung.', (R, rnd, g) => {
  const f1 = R.u(600, 1400), f2 = f1 * R.pick([4 / 3, 3 / 2, 2, 5 / 4]), d1 = R.u(0.04, 0.09), wave = R.pick(['square', 'pulse', 'square']);
  return finish(g, patch({
    n: 3, vary: { pitch: 0.04, time: 0.03 }, peak: 0.5,
    layers: [
      lay('ton1', 'Ton 1', osc(round(f1, 1), { wave, duty: R.u(0.2, 0.5) }), [fade(0.004)], { len: d1, gain: 0.5 }),
      lay('ton2', 'Ton 2', osc(round(f2, 1), { wave, duty: R.u(0.2, 0.5) }), [adsr(0.001, R.u(0.15, 0.4), R.u(0.1, 0.4), 0.05)], { at: d1, len: R.u(0.2, 0.38), gain: 0.5 }),
    ],
    master: [fade(0.02)],
  }), rnd);
});

gen('laser', 'Laser', 'retro', 'Abwärts gleitender Ton, schnell oder langgezogen, mit oder ohne FM.', (R, rnd, g) => {
  const f = R.log(700, 3000), len = R.u(0.1, 0.35), wave = R.pick(['pulse', 'square', 'sawtooth', 'sine']);
  const o = { wave, f2: round(f * R.u(0.08, 0.3), 1), glide: round(len * R.u(0.5, 0.9), 3), duty: R.u(0.15, 0.5) };
  if (wave === 'sine' || R.chance(0.3)) Object.assign(o, { fm: R.u(1, 4), fmRatio: R.pick([0.5, 1.5, 2, 3]), fmTau: R.u(0.03, 0.12) });
  return finish(g, patch({
    len: len + 0.02, n: 3, vary: { pitch: 0.06, time: 0.05 }, peak: wave === 'sine' ? 0.98 : 0.7,
    layers: [lay('laser', 'Laser', osc(round(f, 1), o), [decay(len * R.u(0.25, 0.45), 0.001), fade(0.02)], { len, gain: 0.8 })],
    master: [...(R.chance(0.3) ? [crush(R.int(5, 8), R.u(1, 3))] : []), fade(0.01)],
  }), rnd);
});

gen('sprung', 'Sprung', 'retro', 'Aufwärts gleitender Rechteckton – Hüpfen und Springen.', (R, rnd, g) => {
  const f = R.u(150, 420), len = R.u(0.14, 0.32);
  return finish(g, patch({
    len: len + 0.02, n: 3, vary: { pitch: 0.04, time: 0.03 }, peak: 0.65,
    layers: [lay('sprung', 'Sprung', osc(round(f, 1), { wave: R.pick(['pulse', 'square']), duty: R.u(0.2, 0.5), f2: round(f * R.u(1.8, 3.2), 1), glide: round(len * R.u(0.5, 0.8), 3), vib: R.chance(0.3) ? R.u(0.01, 0.05) : 0, vibF: R.u(8, 20) }), [adsr(0.002, len, R.u(0.2, 0.5), 0.04)], { len, gain: 0.8 })],
    master: [fade(0.015)],
  }), rnd);
});

gen('verstaerkung', 'Verstärkung', 'retro', 'Steigender Ton mit Zerhacken oder Vibrato – Power-up, Bonus, Aufladen.', (R, rnd, g) => {
  const f = R.u(200, 500), len = R.u(0.35, 0.8), chop = R.chance(0.6), wave = R.pick(['square', 'pulse', 'triangle']);
  return finish(g, patch({
    len: len + 0.02, n: 3, vary: { pitch: 0.04, time: 0.04 }, peak: wave === 'triangle' ? 0.8 : 0.55,
    layers: [lay('anstieg', 'Anstieg', osc(round(f, 1), { wave, duty: R.u(0.2, 0.5), f2: round(f * R.u(2.5, 4.5), 1), glide: round(len * R.u(0.6, 0.9), 3), vib: chop ? 0 : R.u(0.03, 0.08), vibF: R.u(10, 18) }),
      [...(chop ? [trem(round(R.u(14, 28), 1), R.u(0.7, 0.95), 'square')] : []), adsr(0.003, len * 2, R.u(0.5, 0.8), R.u(0.05, 0.1))], { len, gain: 0.6 })],
    master: [fade(0.03)],
  }), rnd);
});

gen('wusch', 'Wusch', 'bewegung', 'Luftgeräusch eines Schwungs oder Vorbeiflugs.', (R, rnd, g) => {
  const len = R.u(0.18, 0.7), up = R.chance(0.6), f0 = R.u(300, 900), f1 = f0 * R.u(2, 5), peak = len * R.u(0.3, 0.55);
  return finish(g, patch({
    len, n: 3, vary: { pitch: 0.08, time: 0.08 },
    layers: [
      lay('luft', 'Luft', noise(R.pick(['pink', 'white'])), [bp(round(up ? f0 : f1), round(up ? f1 : f0), R.u(0.8, 2.5)), env([[0, 0.01], [round(peak, 3), 1], [round(len * 0.96, 3), 0.002]])], { len, gain: 1 }),
      ...(R.chance(0.4) ? [lay('pfeifen', 'Pfeifen', noise('white'), [bp(round(f1 * 1.2), round(f1 * 0.8), R.u(4, 9)), env([[0, 0.01], [round(peak, 3), 1], [round(len * 0.9, 3), 0.002]])], { len, gain: R.u(0.1, 0.3) })] : []),
    ],
    master: [fade(0.02)],
  }), rnd);
});

gen('natur', 'Natur', 'natur', 'Windstoß, Tropfen, Knistern oder Donner.', (R, rnd, g) => {
  const kind = R.pick(['wind', 'tropfen', 'knistern', 'donner']);
  let p, label;
  if (kind === 'wind') {
    label = 'Windstoß';
    const len = R.u(1.2, 3), f = R.u(300, 700);
    p = patch({ len, n: 3, vary: { pitch: 0.08, time: 0.08 }, layers: [
      lay('wind', 'Wind', noise('pink'), [bp(round(f), round(f * R.u(1.5, 3)), R.u(0.8, 1.6)), flutter(R.u(2, 5), R.u(0.2, 0.5)), env([[0, 0.01], [round(len * R.u(0.3, 0.5), 3), 1], [round(len * 0.97, 3), 0.002]])], { len, gain: 1 }),
    ], master: [fade(0.1)] });
  } else if (kind === 'tropfen') {
    label = 'Tropfen';
    const f = R.u(600, 1500);
    p = patch({ len: 0.3, n: 4, vary: { pitch: 0.12, time: 0.05 }, layers: [
      lay('plopp', 'Plopp', osc(round(f), { f2: round(f * R.u(1.8, 2.8)), glide: R.u(0.02, 0.05) }), [decay(R.u(0.015, 0.035), 0.0008), fade(0.01)], { len: 0.12, gain: 1 }),
    ], master: [echo([[round(R.u(0.08, 0.15), 3), -16]], 3000), fade(0.03)] });
  } else if (kind === 'knistern') {
    label = 'Knistern';
    const len = R.u(1, 2.5);
    p = patch({ len, n: 3, vary: { pitch: 0.06, time: 0.06 }, layers: [
      lay('funken', 'Funken', grains({ n: R.int(30, 120), t0: 0, t1: round(len - 0.1, 3), f0: R.u(1000, 2000), f1: R.u(5000, 9000), d0: 0.001, d1: 0.004, q: R.u(0.7, 1.5) }), [], { len, gain: 0.9 }),
      lay('glut', 'Glut', noise('brown'), [lp(round(R.u(300, 700))), flutter(8, 0.5), norm()], { len, gain: R.u(0.1, 0.4) }),
    ], master: [fade(0.15, 0.05)] });
  } else {
    label = 'Donner';
    const len = R.u(2.5, 4.5);
    p = patch({ len, n: 3, vary: { pitch: 0.06, time: 0.08 }, layers: [
      lay('schlag', 'Schlag', noise('pink'), [lp(round(R.u(2500, 5000)), 600), decay(R.u(0.08, 0.2), 0.004), norm()], { len: 0.5, gain: R.u(0.4, 0.9) }),
      lay('grollen', 'Grollen', noise('brown'), [lp(round(R.u(600, 1200)), 70), flutter(R.u(3, 8), R.u(0.4, 0.7)), env([[0, 0.05], [0.08, 1], [round(len * R.u(0.15, 0.3), 3), 0.5], [round(len * 0.35, 3), R.u(0.5, 0.9)], [round(len * 0.97, 3), 0.002]]), norm()], { len, gain: 1 }),
    ], master: [fade(0.3)] });
  }
  return finish(g, p, rnd, label);
});

/** Wilder Zufall: ein bis drei Schichten mit beliebiger Quelle und Kette, aber immer mit Hüllkurve und sauberem Ende. */
gen('zufall', 'Zufall', 'sonst', 'Freie Mischung aus allen Quellen und Bausteinen – für Überraschungen.', (R, rnd, g) => {
  const nL = R.int(1, 3), layers = [];
  for (let i = 0; i < nL; i++) {
    const len = R.u(0.08, 0.9), kind = R.pick(['osc', 'osc', 'noise', 'modal', 'pluck', 'grains']);
    let src;
    if (kind === 'osc') { const f = R.log(80, 3000); src = osc(round(f, 1), { wave: R.pick(['sine', 'triangle', 'square', 'sawtooth', 'pulse']), f2: R.chance(0.6) ? round(f * R.log(0.2, 5), 1) : 0, vib: R.chance(0.3) ? R.u(0.01, 0.2) : 0, vibF: R.u(3, 30), fm: R.chance(0.3) ? R.u(0.5, 6) : 0, fmRatio: R.log(0.5, 6), duty: R.u(0.1, 0.5) }); }
    else if (kind === 'noise') src = noise(R.pick(['white', 'pink', 'brown']), R.chance(0.3) ? R.log(0.05, 0.5) : 1);
    else if (kind === 'modal') { const f = R.log(150, 4000); src = modal([[round(f), round(R.log(10, 200)), 1], [round(f * R.u(1.3, 3.1)), round(R.log(5, 100)), R.u(0.2, 0.8)], [round(f * R.u(3, 6)), round(R.log(3, 50)), R.u(0.1, 0.5)]], R.u(0, 0.5)); }
    else if (kind === 'pluck') src = pluck(round(R.log(60, 1200), 1), R.u(0.1, 0.8), R.u(0.2, 0.9));
    else src = grains({ n: R.int(5, 60), t0: 0, t1: round(len * 0.8, 3), f0: R.log(300, 3000), f1: R.log(3000, 10000), d0: 0.002, d1: R.u(0.004, 0.02), q: R.log(0.7, 6) });
    const fx = [];
    if (kind === 'noise' || R.chance(0.4)) fx.push(R.pick([lp(round(R.log(400, 6000)), R.chance(0.5) ? round(R.log(200, 8000)) : 0), hp(round(R.log(100, 3000))), bp(round(R.log(300, 4000)), R.chance(0.5) ? round(R.log(300, 4000)) : 0, R.u(0.7, 4))]));
    if (R.chance(0.3)) fx.push(R.pick([drive(R.u(1.5, 6)), fold(R.u(1, 3)), crush(R.int(3, 8), R.u(1, 6)), ring(round(R.log(30, 800)), 0, R.u(0.5, 1)), trem(R.u(4, 30), R.u(0.4, 0.9)), flutter(R.u(5, 40), R.u(0.3, 0.7))]));
    fx.push(R.chance(0.5) ? decay(round(len * R.u(0.15, 0.35), 4), R.u(0, 0.01)) : adsr(R.u(0.001, len * 0.3), R.u(0.03, len), R.u(0, 0.6), R.u(0.02, len * 0.3)));
    if (kind === 'grains' || kind === 'pluck' || kind === 'modal') fx.push(fade(0.02));
    layers.push(lay(`s${i + 1}`, `Schicht ${i + 1}`, src, fx, { at: i ? R.u(0, 0.15) : 0, len, gain: R.u(0.4, 1) }));
  }
  const master = [];
  if (R.chance(0.3)) master.push(R.pick([echo([[round(R.u(0.06, 0.2), 3), round(R.u(-14, -6), 1)]], round(R.u(1500, 6000))), delay(R.u(0.05, 0.2), R.u(0.2, 0.5), R.u(0.2, 0.4), round(R.u(1500, 5000)))]));
  master.push(fade(0.03));
  return finish(g, patch({ n: 3, vary: { pitch: 0.05, time: 0.05 }, layers, master, peak: 0.8 }), rnd);
});

export const GENERATORS = GEN;

export const presetById = (id) => PRESETS.find((p) => p.id === id) || null;
export const generatorById = (id) => GENERATORS.find((g) => g.id === id) || null;
/** Alle Generatoren einer Rubrik (der erste ist der Hauptgenerator). */
export const genByCat = (cat) => GENERATORS.filter((g) => g.cat === cat);
