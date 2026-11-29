// patch.js — Klangschmiede: Format „klang/1“. Schema der Regler, Prüfen und Ergänzen, Übersetzen in ein Programm, Rechnen.
// Rein: kein DOM, kein window, kein AudioContext; einziger Import ist der Rechenkern. Läuft im Hauptfaden, im Worker und in Node.
//
// ═══ Patch ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
//
//   { format: 'klang/1', name, cat, note, gen, len, ch, n, seed, vary: { pitch, time, gain }, peak, dc, layers: [Schicht], master: [Baustein], use }
//   Schicht  = { id, name, on, solo, src: { type, …Parameter }, fx: [Baustein], at, len, gain, pan, vary, rep: { n, dt, dtK, gainK } }
//   Baustein = { type, on, …Parameter }
//
//   Die Bedeutung jedes Feldes, Bereiche und Vorgaben stehen in den Tabellen SOURCES, EFFECTS, LAYER und TOP (aus ihnen baut die
//   Oberfläche alle Regler). normalize() macht aus beliebiger Eingabe einen gültigen Patch: jedes Feld vorhanden, jede Zahl im Bereich,
//   Unbekanntes verworfen, ids eindeutig. normalize(normalize(x)) ist gleich normalize(x).
//
//   ParamDef = { label, hint, kind, min, max, def, step?, scale: 'lin' | 'log', unit, options?, zero?, vary?, show?, rows?, cols? }
//     kind   freq, time, gain, db, q, ratio, unit, int (Zahlen) · enum (options: [[wert, text]]) · bool · modes, points, taps (Tabellen)
//     unit   'Hz' | 's' | 'dB' | '%' | '×' | ''. Bei '%' ist der Wert ein Anteil (0,25 wird als „25 %“ gezeigt).
//     zero   Text für 0: der Regler hat eine Stellung „aus“; 0 liegt unter min und ist trotzdem gültig (Werte ≤ 0 werden 0).
//     vary   'pitch' | 'time' | null: womit der Wert je Variante streut. Fehlt es, streut kind freq mit der Tonhöhe, kind time mit der Zeit
//            (varyOf(def) liefert den wirksamen Wert).
//     show   (params) → boolean: Regler nur zeigen, wenn er wirkt (z. B. Pulsbreite nur bei Wellenform „Puls“). Der Wert bleibt im Patch.
//     kind gain: linearer Faktor, die Oberfläche zeigt ihn in dB.
//     Tabellen (modes, points, taps): def ist ein Feld von Zeilen, rows = [mindestens, höchstens], cols = [{ label, min, max, unit, scale, vary }].
//   LAYER und TOP benennen verschachtelte Felder mit Punkt ('rep.n', 'vary.pitch'); getAt(obj, pfad) / setAt(obj, pfad, wert) lesen und setzen sie.
//   Abweichende Länge: Bei den Quellen „Ton“ (tone) und „Rauschstoß“ (burst) trägt die Quelle ihre Hüllkurve selbst, die Schicht ist
//   dur + 0,03 s lang; LAYER.len wirkt dort nicht.
//
// ═══ Programm (compile → run, und Paket X druckt es als Code) ════════════════════════════════════════════════════════════════
//
//   Programm = { format: 'klang/1', head, layers: [{ id, name }], steps: [Schritt] }
//   head     = { ch, n, seed, vary: { pitch, time, gain }, len, peak, dc, solo: [id] }   (len nur zur Auskunft; wirksam ist sum.len)
//
//   Ausführen von Variante v (0 ≤ v < n, ganzzahlig):
//     V = K.variant(head.seed, v, head.n, head.vary)                       → { fk, tk, gk, rng(salt) }
//     Aktive Schichten: run-Option solo (id oder [id]) wenn gesetzt, sonst head.solo wenn nicht leer, sonst alle. Schritte mit einem
//     Feld layer, dessen Schicht nicht aktiv ist, entfallen; Schritte mit layer: null gehören zur Summe und laufen immer.
//
//   Wert (überall in args, sec, span, at, gain, len):
//     Zahl, Zeichenkette, true/false        → wie er ist
//     { v, k: 'f', w }                      → v * (1 + (V.fk - 1) * w)           Frequenz, streut mit der Tonhöhe
//     { v, k: 't', w }                      → v * (1 + (V.tk - 1) * w)           Zeit, streut mit der Zeit
//     { v, k: 'g', w }                      → v * V.gk ** w                      Pegel
//     { ref: 'q1_2', i: 0 }                 → vars['q1_2'][0]                    Kanal einer Raumantwort (i: 'c' = Kanal der Summe, s. master)
//     [ … ] / { … }                         → Feld / Objekt mit ausgewerteten Einträgen
//     w ist das Gewicht der Schicht (schicht.vary; auf der Summe 1). Genau diese Formeln, in dieser Schreibweise (gleiches Ergebnis bis aufs Bit).
//
//   Schritte (in Reihenfolge; alle Schritte einer Schicht stehen zusammen und tragen ihre id in layer):
//     { op: 'buf',  layer, to, sec }               const <to> = K.buf(Math.min(12, sec))
//     { op: 'rng',  layer, to, salt }              const <to> = V.rng(salt)                       (salt = id der Schicht; Summe: 'master')
//     { op: 'room', layer, to, args }              const <to> = K.room(args)                      → [links, rechts]; darf zwischengespeichert werden
//     { op: 'call', layer, fn, a, rnd, args, span?, lib? }
//                                                  K[fn](x, ...(rnd ? [<rnd>] : []), ...args)     mit x = <a>
//                                                  span (s): x = <a>.subarray(0, m), m = Math.max(1, Math.min(<a>.length, Math.round(span * K.SR)));
//                                                            nach dem Aufruf <a>.fill(0, m)   (Hüllkurven, die auf 0 enden, und Rückwärts)
//                                                  lib: true → LIB[fn](K, x, ...(rnd ? [<rnd>] : []), ...args) statt K[fn]
//     { op: 'place', layer, a, at, gain, pan }     Einsatz merken: [<a>, at, gain, pan] (eine Wiederholung = ein Schritt)
//     { op: 'sum', len, tail }                     Summe anlegen (layer: null). Länge L in Abtastwerten:
//                                                    len > 0: L = Math.round(len * K.SR)
//                                                    sonst:   L = max über die Einsätze (Math.round(at * K.SR) + <a>.length) (0 ohne Einsätze)
//                                                             + Math.round(tail * K.SR)
//                                                    L = Math.min(Math.round(12 * K.SR), Math.max(Math.round(0.005 * K.SR), L))
//                                                  out = head.ch === 2 ? [new Float32Array(L), new Float32Array(L)] : [new Float32Array(L)]
//                                                  je Einsatz in Reihenfolge: K.place(head.ch === 2 ? out : out[0], <a>, { at, gain, pan })
//     { op: 'master', fn, rnd, args, span?, lib? } für jeden Kanal c von out (0, 1): wie call mit x = out[c] (span und lib ebenso)
//                                                  ({ ref, i: 'c' } in args heißt Kanal c der Raumantwort; Stereo-Hall nimmt so beide Kanäle)
//                                                  span gibt es auf der Summe nur bei selbsttätiger Länge (patch.len = 0)
//     { op: 'norm', peak }                         p = größtes K.peak(out[c]); wenn p > 0: K.gain(out[c], peak / p) für jeden Kanal
//   Abschluss nach dem letzten Schritt:
//     head.dc → K.dc(out[c]) je Kanal. Dann p = größtes K.peak(out[c]); head.peak > 0 und p > 0 → K.gain(out[c], head.peak / p) je Kanal.
//     Ergebnis { ch: out, sr: K.SR, len: L / K.SR, peak: p }.
//   Zwei Sicherungen nur in run (ändern nichts, solange der Rechenkern endliche Werte liefert): nicht endliche Abtastwerte werden 0,
//   Raumantworten werden je Abtastrate und Argumenten zwischengespeichert.
//
//   Namen der Variablen: a<k> Feld der k-ten aktiven Schicht, r<k> ihr Zufall, q<k>_<j> ihre Raumantworten; rm Zufall der Summe, qm_<j>
//   Raumantworten der Summe. Jede Schicht endet mit K.fade(<a>, { outT: 0.003 }) (Schutz gegen Knacken am Feldende).
//   Variante 0 ist immer genau der eingestellte Klang: V.fk = V.tk = V.gk = 1, und der Zufall jeder Schicht hängt nur an Saat und id.
//   Beispiel eines Druckers nach dieser Beschreibung (Abweichung 0 zu run): .claude/sfx-tests/unit/k2-print.test.mjs, Ausgabe
//   .claude/sfx-tests/out/k2/gedruckt-gewehr.js.
//
// ═══ Rechnen (run) ══════════════════════════════════════════════════════════════════════════════════════════════════════════
//   Feld einer Schicht: (Länge + Ausklang ihrer Kette) · T, höchstens 12 s. Quelle bei 0, Bausteine der Reihe nach (nur on).
//   Einsatz k der Wiederholungen bei (at + Σ_{i<k} dt·dtK^i)·T mit Pegel gain·gainK^k·V.gk^vary. Summe wie oben, dann die Kette der
//   Summe je Kanal (Hall in Stereo mit beiden Kanälen der Raumantwort, Normieren gemeinsam), dann dc und peak.

import { forge, KSR, hashStr } from './forge.js';

export const FORMAT = 'klang/1';
export const LIMITS = { layers: 16, fx: 12, len: 12, n: 8, modes: 12, pts: 16, taps: 8 };

export const CATEGORIES = [
  { id: 'waffe', label: 'Waffen' },
  { id: 'explosion', label: 'Explosionen' },
  { id: 'einschlag', label: 'Einschläge' },
  { id: 'schritt', label: 'Schritte' },
  { id: 'mechanik', label: 'Mechanik' },
  { id: 'ui', label: 'Oberfläche' },
  { id: 'signal', label: 'Signale' },
  { id: 'retro', label: 'Retro' },
  { id: 'natur', label: 'Natur' },
  { id: 'bewegung', label: 'Bewegung' },
  { id: 'sonst', label: 'Sonstiges' },
];

// ---------------------------------------------------------------------------------------------------------------------------
// Bausteine der Tabellen
// ---------------------------------------------------------------------------------------------------------------------------
const P = (label, kind, min, max, def, o = {}) => ({ label, hint: '', kind, min, max, def, scale: 'lin', unit: '', ...o });
const freq = (label, min, max, def, o) => P(label, 'freq', min, max, def, { scale: 'log', unit: 'Hz', ...o });
const time = (label, min, max, def, o) => P(label, 'time', min, max, def, { unit: 's', ...o });
const tlog = (label, min, max, def, o) => time(label, min, max, def, { scale: 'log', ...o });
const unit = (label, min, max, def, o) => P(label, 'unit', min, max, def, o);
const pct = (label, min, max, def, o) => P(label, 'unit', min, max, def, { unit: '%', ...o });
const db = (label, min, max, def, o) => P(label, 'db', min, max, def, { unit: 'dB', ...o });
const q = (label, min, max, def, o) => P(label, 'q', min, max, def, { scale: 'log', ...o });
const ratio = (label, min, max, def, o) => P(label, 'ratio', min, max, def, { unit: '×', ...o });
const int = (label, min, max, def, o) => P(label, 'int', min, max, def, { step: 1, ...o });
const choice = (label, options, def, o = {}) => ({ label, hint: '', kind: 'enum', options, def, scale: 'lin', unit: '', ...o });
const bool = (label, def, o = {}) => ({ label, hint: '', kind: 'bool', def, scale: 'lin', unit: '', ...o });

const WAVES = [['sine', 'Sinus'], ['triangle', 'Dreieck'], ['sawtooth', 'Sägezahn'], ['square', 'Rechteck']];
const fOn = (k) => (p) => p[k] > 0;

// ---------------------------------------------------------------------------------------------------------------------------
// Quellen
// ---------------------------------------------------------------------------------------------------------------------------
export const SOURCES = {
  osc: {
    label: 'Oszillator', hint: 'Grundwelle mit Tonhöhe, Gleiten, Vibrato und FM – ohne eigene Hüllkurve.',
    params: {
      wave: choice('Wellenform', [...WAVES, ['pulse', 'Puls']], 'sine'),
      f: freq('Frequenz', 20, 16000, 440, { hint: 'Tonhöhe am Anfang' }),
      f2: freq('Zielfrequenz', 20, 16000, 0, { zero: 'kein Gleiten', hint: 'Tonhöhe, zu der der Ton gleitet' }),
      lin: bool('Linear gleiten', false, { hint: 'Gleichmäßig in Hertz statt in Tonschritten', show: fOn('f2') }),
      glide: tlog('Gleitzeit', 0.005, 4, 0, { zero: 'ganze Länge', hint: 'So lange dauert das Gleiten', show: fOn('f2') }),
      duty: pct('Pulsbreite', 0.05, 0.95, 0.5, { hint: 'Anteil der oberen Hälfte der Welle', show: (p) => p.wave === 'pulse' }),
      vib: pct('Vibrato', 0, 0.5, 0, { hint: 'Wie weit die Tonhöhe schwankt' }),
      vibF: freq('Vibrato-Tempo', 0.5, 60, 6, { vary: null, hint: 'Schwankungen je Sekunde', show: fOn('vib') }),
      fm: unit('FM-Tiefe', 0, 20, 0, { hint: 'Stärke der Frequenzmodulation – macht den Klang metallisch' }),
      fmRatio: ratio('FM-Verhältnis', 0.1, 16, 2, { scale: 'log', hint: 'Frequenz des Modulators im Verhältnis zum Ton', show: fOn('fm') }),
      fmTau: tlog('FM-Abklingzeit', 0.001, 2, 0, { zero: 'gleichbleibend', hint: 'So schnell klingt die Modulation ab', show: fOn('fm') }),
      phase: pct('Startphase', 0, 1, 0, { hint: 'Wo in der Welle der Ton beginnt' }),
    },
  },
  noise: {
    label: 'Rauschen', hint: 'Rauschen in drei Farben, auf Wunsch gröber.',
    params: {
      color: choice('Farbe', [['white', 'Weiß'], ['pink', 'Rosa'], ['brown', 'Braun']], 'white', { hint: 'Weiß ist hell, Braun dumpf' }),
      rate: pct('Körnung', 0.02, 1, 1, { scale: 'log', hint: 'Unter 100 % gröber und dunkler' }),
    },
  },
  click: {
    label: 'Klick', hint: 'Kurzer, scharfer Knack.',
    params: { dur: tlog('Dauer', 0.0005, 0.02, 0.002) },
  },
  pulse: {
    label: 'Druckstoß', hint: 'Druckwelle eines Knalls.',
    params: {
      shape: choice('Form', [['friedlander', 'Druckwelle'], ['nwave', 'N-Welle']], 'friedlander', { hint: 'Druckwelle klingt aus, N-Welle ist ein Überschallknall' }),
      T: tlog('Dauer', 0.0002, 0.05, 0.004, { hint: 'Länge der Überdruck-Phase' }),
      b: unit('Abfall', 0.2, 4, 1.2, { hint: 'Wie steil der Druck abfällt', show: (p) => p.shape === 'friedlander' }),
    },
  },
  modal: {
    label: 'Resonanzen', hint: 'Abklingende Töne wie bei angeschlagenem Metall oder Holz.',
    params: {
      modes: {
        label: 'Resonanzen', hint: 'Je Zeile ein Ton: Frequenz, Abklingzeit, Pegel', kind: 'modes', scale: 'lin', unit: '',
        def: [[800, 60, 1], [1250, 40, 0.6], [2100, 25, 0.35]], rows: [1, LIMITS.modes],
        cols: [
          { label: 'Frequenz', min: 20, max: 20000, unit: 'Hz', scale: 'log', vary: 'pitch' },
          { label: 'Abklingzeit', min: 0.5, max: 4000, unit: 'ms', scale: 'log', vary: 'time' },
          { label: 'Pegel', min: 0, max: 1, unit: '', scale: 'lin', vary: null },
        ],
      },
      strike: pct('Anschlag', 0, 1, 0.3, { hint: 'Lautstärke des Klicks am Anfang' }),
    },
  },
  pluck: {
    label: 'Saite', hint: 'Gezupfte Saite.',
    params: {
      f: freq('Frequenz', 30, 4000, 220),
      tau: tlog('Abklingzeit', 0.02, 4, 0.5, { hint: 'So lange klingt die Saite' }),
      bright: pct('Helligkeit', 0, 1, 0.5, { hint: 'Heller oder weicher Anschlag' }),
    },
  },
  grains: {
    label: 'Körner', hint: 'Viele kurze Rauschkörner – Trümmer, Knistern, Kies.',
    params: {
      n: int('Anzahl', 1, 200, 20),
      t0: time('Beginn', 0, 5, 0, { hint: 'Zeit des ersten Korns' }),
      t1: time('Ende', 0.01, 10, 0.3, { hint: 'Zeit des letzten Korns' }),
      f0: freq('Frequenz von', 100, 12000, 1500),
      f1: freq('Frequenz bis', 100, 12000, 5000),
      d0: tlog('Kornlänge von', 0.001, 0.1, 0.004),
      d1: tlog('Kornlänge bis', 0.001, 0.1, 0.01),
      q: q('Güte', 0.3, 20, 2.5, { hint: 'Hoch: tonale Körner, niedrig: rauschig' }),
      dens: unit('Verdichtung', 0.2, 5, 1, { hint: 'Über 1 drängen sich die Körner am Anfang' }),
    },
  },
  tone: {
    label: 'Ton', hint: 'Ton mit eigener Hüllkurve, genau wie tone() in fableOS.',
    params: {
      wave: choice('Wellenform', WAVES, 'sine'),
      f: freq('Frequenz', 20, 16000, 440),
      f2: freq('Zielfrequenz', 20, 16000, 0, { zero: 'keins', hint: 'Tonhöhe am Ende' }),
      dur: time('Dauer', 0.005, 4, 0.12),
      vol: P('Lautstärke', 'gain', 0.0001, 1, 0.2, { scale: 'log' }),
      attack: tlog('Anstieg', 0.0005, 0.5, 0.004, { hint: 'Zeit bis zur vollen Lautstärke' }),
    },
  },
  burst: {
    label: 'Rauschstoß', hint: 'Gefilterter Rauschstoß mit eigener Hüllkurve.',
    params: {
      ftype: choice('Filter', [['lowpass', 'Tiefpass'], ['highpass', 'Hochpass'], ['bandpass', 'Bandpass']], 'lowpass'),
      f: freq('Grenzfrequenz', 20, 16000, 2000),
      f2: freq('Zielfrequenz', 20, 16000, 0, { zero: 'fest', hint: 'Grenzfrequenz am Ende' }),
      q: q('Güte', 0.1, 20, 0.7, { hint: 'Bei Tief- und Hochpass in dB, beim Bandpass als Faktor' }),
      dur: time('Dauer', 0.005, 4, 0.1),
      vol: P('Lautstärke', 'gain', 0.0001, 1, 0.5, { scale: 'log' }),
      attack: tlog('Anstieg', 0.0005, 0.5, 0.001),
      rate: pct('Körnung', 0.02, 1, 1, { scale: 'log', hint: 'Unter 100 % gröber und dunkler' }),
    },
  },
};

// ---------------------------------------------------------------------------------------------------------------------------
// Bausteine (Effekte). tail(p, len) = zusätzliche Sekunden, die der Baustein hinter einem len s langen Signal braucht.
// ---------------------------------------------------------------------------------------------------------------------------
const noTail = () => 0;
/** Ausklang einer Rückkopplung: Zeit, bis fb^k unter −60 dB fällt (fb ≈ 0: keiner). */
const fbTail = (d, fb, max) => (Math.abs(fb) < 1e-3 ? 0 : Math.min(max, (d * Math.log(0.001)) / Math.log(Math.abs(fb))));
const filterFx = (label, f, qd, hint, poles = true) => ({
  label, group: 'Filter', hint, tail: noTail,
  params: {
    f: freq('Grenzfrequenz', 20, 20000, f),
    f2: freq('Zielfrequenz', 20, 20000, 0, { zero: 'fest', hint: 'Die Frequenz gleitet über die Länge dorthin' }),
    q: q('Güte', 0.3, 20, qd, { hint: 'Hoch: schmal und betont' }),
    ...(poles ? { poles: choice('Flanke', [[2, '12 dB/Oktave'], [4, '24 dB/Oktave']], 2, { hint: 'Wie steil das Filter trennt' }) } : {}),
  },
});

/** Raumantworten der vier Zonen, Zahlen aus RAUM in shooter.js; seed wie dort (FNV-1a von 'raum.<zone>'), ret = Rückweg in dB. */
export const ROOMS = {
  hof: { label: 'Hof', len: 1.6, dens: [1500, 300], rt: 1.3, bp: [250, 3000], early: [[47, -8], [83, -11], [131, -13], [197, -16], [263, -19]], earlyLp: 2500, spread: 0.004, ret: -10, seed: hashStr('raum.hof') },
  halle: { label: 'Halle', len: 1.0, dens: [3000, 3000], rt: 0.9, lp: [9000, 2200], early: [[9, -4], [14, -6], [22, -7], [31, -9], [43, -11]], ret: -7, seed: hashStr('raum.halle') },
  gasse: { label: 'Gasse', len: 0.7, dens: [2000, 2000], rt: 0.55, bp: [400, 5000], comb: [0.017, 0.021, 0.55], ret: -9, seed: hashStr('raum.gasse') },
  raum: { label: 'Raum', len: 0.35, dens: [4000, 4000], rt: 0.28, lp: [6000, 3000], early: [[4, -3], [7, -5], [11, -7]], ret: -8, seed: hashStr('raum.raum') },
};

export const EFFECTS = {
  lp: filterFx('Tiefpass', 2000, 0.707, 'Lässt die Tiefen durch, dämpft die Höhen.'),
  hp: filterFx('Hochpass', 200, 0.707, 'Lässt die Höhen durch, dämpft die Tiefen.'),
  bp: filterFx('Bandpass', 1000, 1.5, 'Lässt nur ein Band um die Mittenfrequenz durch.'),
  notch: filterFx('Kerbfilter', 1000, 4, 'Schneidet ein schmales Band heraus.', false),
  bell: {
    label: 'Glocke', group: 'Filter', hint: 'Hebt ein Band an oder senkt es ab.', tail: noTail,
    params: { f: freq('Frequenz', 20, 20000, 1000), q: q('Güte', 0.3, 20, 1), db: db('Verstärkung', -24, 24, 6) },
  },
  shelf: {
    label: 'Kuhschwanz', group: 'Filter', hint: 'Hebt alle Tiefen oder alle Höhen an oder senkt sie ab.', tail: noTail,
    params: { side: choice('Seite', [['low', 'Tiefen'], ['high', 'Höhen']], 'low'), f: freq('Frequenz', 20, 20000, 200), db: db('Verstärkung', -24, 24, 6) },
  },
  adsr: {
    label: 'Hüllkurve (ADSR)', group: 'Hüllkurve', hint: 'Anstieg, Abfall, Halten, Ausklingen.', tail: noTail,
    params: {
      att: time('Anstieg', 0, 2, 0.002), dec: tlog('Abfall', 0.001, 4, 0.08, { hint: 'Zeit des Abfalls auf den Haltepegel' }),
      sus: pct('Haltepegel', 0, 1, 0), rel: time('Ausklingen', 0, 4, 0.02, { hint: 'Ausblenden am Ende der Schicht' }),
    },
  },
  decay: {
    label: 'Abklingen', group: 'Hüllkurve', hint: 'Klingt gleichmäßig ab.', tail: noTail,
    params: { attack: time('Anstieg', 0, 0.5, 0.001), tau: tlog('Abklingzeit', 0.001, 4, 0.1, { hint: 'Nach dieser Zeit ist der Pegel auf gut ein Drittel gefallen' }) },
  },
  env: {
    label: 'Hüllkurve (Punkte)', group: 'Hüllkurve', hint: 'Freie Hüllkurve aus Punkten.', tail: noTail,
    params: {
      pts: {
        label: 'Punkte', hint: 'Zeit und Pegel; dazwischen gleitet der Pegel exponentiell', kind: 'points', scale: 'lin', unit: '',
        def: [[0, 0.02], [0.02, 1], [0.3, 0.003]], rows: [2, LIMITS.pts],
        cols: [
          { label: 'Zeit', min: 0, max: 12, unit: 's', scale: 'lin', vary: 'time' },
          { label: 'Pegel', min: 0.00001, max: 1, unit: '', scale: 'log', vary: null },
        ],
      },
    },
  },
  fade: {
    label: 'Blenden', group: 'Hüllkurve', hint: 'Weich ein- und ausblenden.', tail: noTail,
    params: { inT: time('Einblenden', 0, 2, 0), outT: time('Ausblenden', 0, 4, 0.02) },
  },
  drive: {
    label: 'Sättigung', group: 'Verzerrung', hint: 'Weiche Verzerrung wie ein übersteuerter Verstärker.', tail: noTail,
    params: { k: ratio('Stärke', 0.1, 20, 2, { scale: 'log' }) },
  },
  fold: {
    label: 'Faltung', group: 'Verzerrung', hint: 'Faltet laute Stellen zurück – schrill und metallisch.', tail: noTail,
    params: { k: ratio('Stärke', 0.2, 8, 1.5, { scale: 'log' }) },
  },
  crush: {
    label: 'Bitbrecher', group: 'Verzerrung', hint: 'Weniger Stufen und gröbere Abtastung – klingt nach alter Spielkonsole.', tail: noTail,
    params: { bits: int('Bits', 1, 16, 8, { hint: 'Wenige Bits: rau' }), down: ratio('Vergröbern', 1, 64, 4, { scale: 'log', hint: 'Jeden Wert so oft wiederholen' }) },
  },
  clip: {
    label: 'Hart begrenzen', group: 'Verzerrung', hint: 'Schneidet alles über der Schwelle ab.', tail: noTail,
    params: { level: unit('Schwelle', 0.05, 1, 0.6) },
  },
  comb: {
    label: 'Kamm', group: 'Zeit', hint: 'Sehr kurzes Echo mit Rückkopplung – klingt nach Rohr oder Röhre.',
    tail: (p) => fbTail(p.delay, p.fb, 2),
    params: { delay: tlog('Verzögerung', 0.0005, 0.1, 0.02), fb: unit('Rückkopplung', -0.98, 0.98, 0.5), damp: pct('Dämpfung', 0, 1, 0, { hint: 'Macht die Wiederholungen dunkler' }) },
  },
  delay: {
    label: 'Echo (Schleife)', group: 'Zeit', hint: 'Wiederholungen, die leiser werden.',
    tail: (p) => Math.min(6, p.time + fbTail(p.time, p.fb, 6)),
    params: {
      time: tlog('Abstand', 0.01, 1.5, 0.18), fb: pct('Rückkopplung', 0, 0.95, 0.35, { hint: 'Wie viel jeder Durchgang zurückgibt' }),
      mix: pct('Anteil', 0, 1, 0.3), lp: freq('Tiefpass', 200, 12000, 0, { zero: 'aus', hint: 'Wiederholungen werden dunkler' }),
    },
  },
  echo: {
    label: 'Echos (einzeln)', group: 'Zeit', hint: 'Einzelne Kopien mit eigener Zeit und eigenem Pegel.',
    tail: (p) => Math.max(0, ...p.taps.map((r) => r[0])),
    params: {
      taps: {
        label: 'Echos', hint: 'Je Zeile ein Echo: Zeit und Pegel', kind: 'taps', scale: 'lin', unit: '',
        def: [[0.14, -6], [0.26, -10]], rows: [1, LIMITS.taps],
        cols: [
          { label: 'Zeit', min: 0.001, max: 2, unit: 's', scale: 'log', vary: 'time' },
          { label: 'Pegel', min: -60, max: 6, unit: 'dB', scale: 'lin', vary: null },
        ],
      },
      lp: freq('Tiefpass', 200, 12000, 0, { zero: 'aus', hint: 'Echos werden dunkler' }),
    },
  },
  reverb: {
    label: 'Hall', group: 'Zeit', hint: 'Raumklang aus den Räumen von Sperrzone oder einem eigenen Raum.',
    tail: (p) => (p.room === 'eigen' ? p.len : ROOMS[p.room].len),
    params: {
      room: choice('Raum', [['hof', 'Hof'], ['halle', 'Halle'], ['gasse', 'Gasse'], ['raum', 'Raum'], ['eigen', 'Eigener']], 'halle'),
      mix: pct('Anteil', 0, 1, 0.25),
      len: time('Länge', 0.1, 4, 1, { hint: 'Länge der Raumantwort', show: (p) => p.room === 'eigen' }),
      rt: time('Nachhallzeit', 0.05, 4, 0.9, { hint: 'Zeit, bis der Hall um 60 dB leiser ist', show: (p) => p.room === 'eigen' }),
      tone: freq('Klangfarbe', 500, 16000, 6000, { hint: 'Tiefpass des Halls – niedrig klingt dumpf', show: (p) => p.room === 'eigen' }),
    },
  },
  chorus: {
    label: 'Chorus', group: 'Zeit', hint: 'Schwebende Verdopplung.', tail: noTail,
    params: {
      rate: freq('Tempo', 0.05, 10, 0.8, { vary: null, hint: 'Schwankungen je Sekunde' }),
      depth: tlog('Tiefe', 0.0001, 0.01, 0.003), delay: tlog('Verzögerung', 0.0005, 0.03, 0.012),
      fb: unit('Rückkopplung', -0.9, 0.9, 0), mix: pct('Anteil', 0, 1, 0.5),
    },
  },
  speed: {
    label: 'Tempo', group: 'Zeit', hint: 'Schneller und höher oder langsamer und tiefer.',
    tail: (p, len) => (p.k < 1 ? Math.min(LIMITS.len, len * (1 / p.k - 1)) : 0),
    params: { k: ratio('Faktor', 0.25, 4, 1, { scale: 'log' }) },
  },
  reverse: { label: 'Rückwärts', group: 'Zeit', hint: 'Spielt die Schicht rückwärts.', tail: noTail, params: {} },
  trem: {
    label: 'Tremolo', group: 'Modulation', hint: 'Lautstärke schwankt regelmäßig.', tail: noTail,
    params: {
      f: freq('Tempo', 0.5, 200, 8, { vary: null }), depth: pct('Tiefe', 0, 1, 0.5),
      shape: choice('Form', [['sine', 'Weich'], ['square', 'Hart']], 'sine'),
    },
  },
  ring: {
    label: 'Ringmodulator', group: 'Modulation', hint: 'Multipliziert mit einem Sinus – metallisch, nach Roboter.', tail: noTail,
    params: { f: freq('Frequenz', 1, 8000, 300), f2: freq('Zielfrequenz', 1, 8000, 0, { zero: 'fest' }), mix: pct('Anteil', 0, 1, 1) },
  },
  flutter: {
    label: 'Flattern', group: 'Modulation', hint: 'Unruhige, zufällige Lautstärke – Flügel, Motor, Feuer.', tail: noTail,
    params: { rate: freq('Tempo', 0.5, 200, 12, { hint: 'Änderungen je Sekunde' }), depth: pct('Tiefe', 0, 1, 0.4) },
  },
  gain: {
    label: 'Pegel', group: 'Pegel', hint: 'Lauter oder leiser.', tail: noTail,
    params: { db: db('Pegel', -40, 24, 0) },
  },
  comp: {
    label: 'Kompressor', group: 'Pegel', hint: 'Macht laute Stellen leiser und den Klang dichter.', tail: noTail,
    params: {
      thr: db('Schwelle', -60, 0, -18), ratio: ratio('Verhältnis', 1, 20, 4, { scale: 'log' }),
      attack: tlog('Ansprechzeit', 0.0001, 0.1, 0.003), release: tlog('Rücklaufzeit', 0.005, 1, 0.08), makeup: db('Aufholen', 0, 24, 0),
    },
  },
  limit: {
    label: 'Begrenzer', group: 'Pegel', hint: 'Hält die Spitze sicher unter der Decke.', tail: noTail,
    params: { ceil: unit('Decke', 0.1, 1, 0.98), release: tlog('Rücklaufzeit', 0.005, 0.5, 0.05) },
  },
  dc: { label: 'Gleichanteil weg', group: 'Pegel', hint: 'Entfernt einen Versatz der Nulllinie.', tail: noTail, params: {} },
  norm: { label: 'Normieren', group: 'Pegel', hint: 'Bringt die Spitze auf einen festen Wert.', tail: noTail, params: { peak: unit('Spitze', 0.05, 1, 1) } },
};

// ---------------------------------------------------------------------------------------------------------------------------
// Lage einer Schicht und Einstellungen des ganzen Klangs
// ---------------------------------------------------------------------------------------------------------------------------
export const LAYER = {
  at: time('Einsatz', 0, 10, 0, { hint: 'Wann die Schicht beginnt' }),
  len: tlog('Länge', 0.005, 12, 0.3, { hint: 'Länge der Quelle (bei „Ton“ und „Rauschstoß“ ohne Wirkung)' }),
  gain: P('Pegel', 'gain', 0, 8, 1, { hint: 'Lautstärke der Schicht in der Summe (bis +18 dB)' }),
  pan: unit('Seite', -1, 1, 0, { hint: 'Links −1, Mitte 0, rechts 1 (nur in Stereo)' }),
  vary: ratio('Streuung', 0, 2, 1, { hint: 'Wie stark die Streuung der Varianten auf diese Schicht wirkt' }),
  'rep.n': int('Wiederholungen', 1, 12, 1, { hint: 'Wie oft die Schicht erklingt' }),
  'rep.dt': tlog('Abstand', 0.005, 2, 0.1, { hint: 'Zeit zwischen zwei Wiederholungen' }),
  'rep.dtK': ratio('Abstand-Faktor', 0.3, 1.5, 1, { vary: null, hint: 'Jeder Abstand mal diesem Faktor – unter 1 schneller werdend' }),
  'rep.gainK': ratio('Pegel-Faktor', 0.1, 1.2, 0.6, { hint: 'Jede Wiederholung mal diesem Pegel' }),
};

export const TOP = {
  len: tlog('Länge', 0.005, 12, 0, { zero: 'selbsttätig', hint: 'Gesamtlänge; selbsttätig = Ende der letzten Schicht und ihres Ausklangs' }),
  ch: choice('Kanäle', [[1, 'Mono'], [2, 'Stereo']], 1),
  n: int('Varianten', 1, LIMITS.n, 3, { hint: 'So viele Abwandlungen hat der Klang' }),
  seed: int('Saat', 0, 4294967295, 1, { hint: 'Startwert des Zufalls' }),
  peak: unit('Spitze', 0.05, 1, 0.98, { zero: 'nicht normieren', hint: 'Lautester Wert nach der Summe' }),
  dc: bool('Gleichanteil weg', true, { hint: 'Nulllinie am Ende ausgleichen' }),
  'vary.pitch': pct('Streuung Tonhöhe', 0, 0.3, 0.04, { hint: 'Wie weit die Varianten in der Tonhöhe auseinanderliegen' }),
  'vary.time': pct('Streuung Zeit', 0, 0.3, 0.06, { hint: 'Wie weit die Varianten in der Länge auseinanderliegen' }),
  'vary.gain': db('Streuung Pegel', 0, 6, 0, { hint: 'Pegelunterschied der Schichten zwischen den Varianten' }),
};

/** Wirksame Streuung eines Parameters: 'pitch' | 'time' | null. */
export const varyOf = (d) => ('vary' in d ? d.vary : d.kind === 'freq' ? 'pitch' : d.kind === 'time' ? 'time' : null);
/** Verschachteltes Feld lesen bzw. setzen ('rep.n'). setAt verändert obj. */
export const getAt = (o, path) => path.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o);
export function setAt(o, path, v) {
  const ks = path.split('.'), last = ks.pop();
  let x = o;
  for (const k of ks) x = x[k] && typeof x[k] === 'object' ? x[k] : (x[k] = {});
  x[last] = v;
  return o;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Rechenkern je Abtastrate, Weitergabe von K.variant
// ---------------------------------------------------------------------------------------------------------------------------
const KS = new Map();
const kOf = (sr = KSR) => { let K = KS.get(sr); if (!K) KS.set(sr, (K = forge(sr))); return K; };
/** Nur für Prüfungen: K.variant des Rechenkerns (48 kHz). */
export const vary = (seed, v, n, opts) => kOf(KSR).variant(seed, v, n, opts);

/** Hilfen, die das Programm mit lib: true aufruft. Paket X druckt sie mit LIB.<fn>.toString() in ein Objektliteral. */
export const LIB = {
  /** Rauschen mit Körnung: rate < 1 rechnet ceil(Länge·rate)+2 Stützwerte und verbindet sie linear (gröber und dunkler). */
  noise(K, a, rnd, { color = 'white', rate = 1 } = {}) {
    if (rate >= 1) return K.noise(a, rnd, color);
    const m = Math.ceil(a.length * rate) + 2, c = K.noise(new Float32Array(m), rnd, color);
    let p = 0, j = 0;
    for (let i = 0; i < a.length; i++) {
      a[i] = c[j] + (c[j + 1] - c[j]) * p;
      p += rate;
      while (p >= 1) { p -= 1; if (j < m - 2) j++; }
    }
    return a;
  },
};

// ---------------------------------------------------------------------------------------------------------------------------
// Vorlagen
// ---------------------------------------------------------------------------------------------------------------------------
const clone = (x) => JSON.parse(JSON.stringify(x));
const defaults = (params) => { const o = {}; for (const [k, d] of Object.entries(params)) o[k] = clone(d.def); return o; };

export function blankFx(type) {
  const e = EFFECTS[type];
  if (!e) throw new TypeError(`Unbekannter Baustein: ${type}`);
  return { type, on: true, ...defaults(e.params) };
}

/** Schicht mit Vorgabewerten. Oszillator und Rauschen bekommen eine kurze Hüllkurve, damit sie nicht hart abreißen. */
export function blankLayer(type = 'osc', id = 'l1') {
  const s = SOURCES[type];
  if (!s) throw new TypeError(`Unbekannte Quelle: ${type}`);
  const fx = [];
  if (type === 'osc') fx.push({ ...blankFx('adsr'), dec: 0.12, sus: 0.5, rel: 0.06 });
  if (type === 'noise') fx.push(blankFx('decay'));
  return {
    id: String(id), name: s.label, on: true, solo: false, src: { type, ...defaults(s.params) }, fx,
    at: 0, len: 0.3, gain: 1, pan: 0, vary: 1, rep: { n: 1, dt: 0.1, dtK: 1, gainK: 0.6 },
  };
}

export function blankPatch(name = 'Unbenannt') {
  return {
    format: FORMAT, name: String(name), cat: 'sonst', note: '', gen: '',
    len: 0, ch: 1, n: 3, seed: 1, vary: { pitch: 0.04, time: 0.06, gain: 0 }, peak: 0.98, dc: true,
    layers: [blankLayer('osc', 'l1')], master: [], use: {},
  };
}

// ---------------------------------------------------------------------------------------------------------------------------
// Prüfen und Ergänzen
// ---------------------------------------------------------------------------------------------------------------------------
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const NUM_KINDS = new Set(['freq', 'time', 'gain', 'db', 'q', 'ratio', 'unit', 'int']);
const toNum = (x) => (typeof x === 'number' ? x : typeof x === 'string' && x.trim() !== '' ? Number(x) : NaN);
const str = (x, max, def = '') => (typeof x === 'string' ? x.trim().slice(0, max) : def);

function normNum(d, x) {
  let v = toNum(x);
  if (Number.isNaN(v)) return d.def;
  if (d.zero !== undefined && v <= 0) return 0;
  if (d.kind === 'int' && Number.isFinite(v)) v = Math.round(v);
  v = Math.min(d.max, Math.max(d.min, v));
  return v === 0 ? 0 : v;                                          // −0 → 0
}

function normRows(d, x) {
  if (!Array.isArray(x)) return clone(d.def);
  const rows = [];
  for (const r of x) {
    if (rows.length >= d.rows[1]) break;
    if (!Array.isArray(r)) continue;
    const row = d.cols.map((c, j) => { const v = toNum(r[j]); return Number.isNaN(v) ? NaN : Math.min(c.max, Math.max(c.min, v)) || 0; });
    if (!row.some(Number.isNaN)) rows.push(row);
  }
  if (d.kind === 'points') rows.sort((a, b) => a[0] - b[0]);
  return rows.length < d.rows[0] ? clone(d.def) : rows;
}

/** Ein Wert nach seiner ParamDef. */
export function normValue(d, x) {
  if (d.kind === 'enum') {
    const loose = typeof x === 'number' || typeof x === 'string';           // '2' passt zu 2 (nur Zahlen und Texte vergleichen)
    const o = d.options.find(([v]) => v === x || (loose && String(v) === String(x)));
    return o ? o[0] : d.def;
  }
  if (d.kind === 'bool') return typeof x === 'boolean' ? x : d.def;
  if (d.rows) return normRows(d, x);
  return normNum(d, x);
}
const normParams = (defs, raw) => { const o = {}; for (const [k, d] of Object.entries(defs)) o[k] = normValue(d, raw?.[k]); return o; };

function normFx(x) {
  if (!isObj(x) || typeof x.type !== 'string' || !Object.hasOwn(EFFECTS, x.type)) return null;
  return { type: x.type, on: typeof x.on === 'boolean' ? x.on : true, ...normParams(EFFECTS[x.type].params, x) };
}
const normChain = (list) => (Array.isArray(list) ? list.map(normFx).filter(Boolean).slice(0, LIMITS.fx) : []);

const ID_OK = /^[A-Za-z0-9_.-]{1,24}$/;
function normLayer(x, id) {
  let src = x.src;
  if (src === undefined || src === null) src = { type: 'osc' };
  if (!isObj(src) || typeof src.type !== 'string' || !Object.hasOwn(SOURCES, src.type)) return null;
  const S = SOURCES[src.type], r = isObj(x.rep) ? x.rep : {};
  return {
    id, name: str(x.name, 40) || S.label,
    on: typeof x.on === 'boolean' ? x.on : true, solo: typeof x.solo === 'boolean' ? x.solo : false,
    src: { type: src.type, ...normParams(S.params, src) }, fx: normChain(x.fx),
    at: normValue(LAYER.at, x.at), len: normValue(LAYER.len, x.len), gain: normValue(LAYER.gain, x.gain),
    pan: normValue(LAYER.pan, x.pan), vary: normValue(LAYER.vary, x.vary),
    rep: { n: normValue(LAYER['rep.n'], r.n), dt: normValue(LAYER['rep.dt'], r.dt), dtK: normValue(LAYER['rep.dtK'], r.dtK), gainK: normValue(LAYER['rep.gainK'], r.gainK) },
  };
}

function normUse(u) {
  if (!isObj(u)) return {};
  try { const c = JSON.parse(JSON.stringify(u)); return isObj(c) ? c : {}; } catch { return {}; }
}

/**
 * → gültiger Patch (neues Objekt, die Eingabe bleibt unberührt). Wirft TypeError, wenn input kein Objekt ist oder format nicht
 * 'klang/1' heißt (ein fehlendes format gilt als klang/1). Alles andere wird ergänzt, geklemmt oder verworfen.
 */
export function normalize(input) {
  if (!isObj(input)) throw new TypeError('Ein Patch muss ein Objekt sein.');
  if (input.format !== undefined && input.format !== FORMAT) throw new TypeError(`Unbekanntes Format: ${String(input.format)}`);
  const v = isObj(input.vary) ? input.vary : {};
  // Schichten: gültige, eindeutige ids bleiben, die übrigen bekommen l1, l2, … (frei gebliebene Nummern)
  const raw = (Array.isArray(input.layers) ? input.layers : []).filter(isObj);
  const used = new Set(), ids = raw.map((l) => (typeof l.id === 'string' && ID_OK.test(l.id) && l.id !== 'master' && !used.has(l.id) ? (used.add(l.id), l.id) : null));
  let k = 1;
  const layers = [];
  for (let i = 0; i < raw.length && layers.length < LIMITS.layers; i++) {
    let id = ids[i];
    if (!id) { while (used.has(`l${k}`)) k++; id = `l${k}`; used.add(id); }
    const l = normLayer(raw[i], id);
    if (l) layers.push(l);
  }
  return {
    format: FORMAT, name: str(input.name, 80) || 'Unbenannt',
    cat: CATEGORIES.some((c) => c.id === input.cat) ? input.cat : 'sonst', note: str(input.note, 2000), gen: str(input.gen, 64),
    len: normValue(TOP.len, input.len), ch: normValue(TOP.ch, input.ch), n: normValue(TOP.n, input.n), seed: normValue(TOP.seed, input.seed),
    vary: { pitch: normValue(TOP['vary.pitch'], v.pitch), time: normValue(TOP['vary.time'], v.time), gain: normValue(TOP['vary.gain'], v.gain) },
    peak: normValue(TOP.peak, input.peak), dc: normValue(TOP.dc, input.dc),
    layers, master: normChain(input.master), use: normUse(input.use),
  };
}

// ---------------------------------------------------------------------------------------------------------------------------
// Längen
// ---------------------------------------------------------------------------------------------------------------------------
/** Grundlänge der Quelle einer Schicht in s (ohne Streuung). */
const srcLen = (L) => (L.src.type === 'tone' || L.src.type === 'burst' ? L.src.dur + 0.03 : L.len);
/** Kette durchgehen: Länge vor jedem Baustein (spans) und am Ende (end), alles ohne Streuung. */
function chainPlan(fx, len) {
  const spans = [];
  let act = len;
  for (const x of fx) { spans.push(act); act += EFFECTS[x.type].tail(x, act) || 0; }
  return { spans, end: act };
}
/** Einsatzzeiten der Wiederholungen (ohne Streuung). */
function repTimes(L) {
  const out = [];
  let t = L.at, dt = L.rep.dt;
  for (let k = 0; k < L.rep.n; k++) { out.push(t); t += dt; dt *= L.rep.dtK; }
  return out;
}
const audible = (p) => { const on = p.layers.filter((l) => l.on), solo = on.filter((l) => l.solo); return solo.length ? solo : on; };
const clampLen = (s) => Math.min(LIMITS.len, Math.max(0.005, s));

/** Länge des Klangs in s ohne Streuung, mit Ausklang der Ketten (wie run bei Variante 0, bis auf das Runden auf Abtastwerte). */
export function patchLength(patch) {
  if (patch.len > 0) return clampLen(patch.len);
  let end = 0;
  for (const L of audible(patch)) {
    const buf = Math.min(LIMITS.len, chainPlan(L.fx.filter((x) => x.on), srcLen(L)).end);
    for (const t of repTimes(L)) end = Math.max(end, t + buf);
  }
  return clampLen(end + chainPlan(patch.master.filter((x) => x.on), end).end - end);
}

// ---------------------------------------------------------------------------------------------------------------------------
// Übersetzen
// ---------------------------------------------------------------------------------------------------------------------------
const VK = { pitch: 'f', time: 't' };
/** Wert mit Streuung: Zahl, wenn er nicht streut (oder 0 ist), sonst { v, k, w }. */
const val = (v, k, w) => (k && w && v !== 0 ? { v, k, w } : v);

/** Quellen: c.call(fn, args, opts), c.P(name) = Parameter mit Streuung, c.t(s)/c.f(hz) = Zeit/Frequenz mit Streuung, c.len = Grundlänge. */
const SRC_BUILD = {
  osc: (S, c) => c.call('osc', [{
    type: S.wave, f: c.P('f'), f2: c.P('f2'), lin: S.lin, glide: c.P('glide'), dur: c.t(c.len), gain: 1, phase: S.phase,
    duty: S.duty, vib: S.vib, vibF: c.P('vibF'), fm: S.fm, fmRatio: S.fmRatio, fmTau: c.P('fmTau'),
  }]),
  noise: (S, c) => (S.rate >= 1
    ? c.call('noise', [S.color], { rnd: true, span: c.t(c.len) })
    : c.call('noise', [{ color: S.color, rate: S.rate }], { rnd: true, span: c.t(c.len), lib: true })),
  click: (S, c) => c.call('click', [{ dur: c.P('dur'), gain: 1 }], { rnd: true }),
  pulse: (S, c) => (S.shape === 'nwave'
    ? c.call('nwave', [{ dur: c.P('T'), gain: 1 }])
    : c.call('friedlander', [{ T: c.P('T'), b: S.b, gain: 1 }])),
  modal: (S, c) => {
    if (S.strike > 0) c.call('click', [{ dur: c.t(0.0015), gain: S.strike }], { rnd: true });
    c.call('modal', [{ modes: S.modes.map(([hz, ms, g]) => [c.f(hz), c.t(ms), g]) }]);
  },
  pluck: (S, c) => c.call('pluck', [{ f: c.P('f'), tau: c.P('tau'), bright: S.bright, gain: 1 }], { rnd: true }),
  grains: (S, c) => c.call('grains', [{
    n: S.n, t0: c.P('t0'), t1: c.P('t1'), f0: c.P('f0'), f1: c.P('f1'), d0: c.P('d0'), d1: c.P('d1'), q: S.q, gain: 1, dens: S.dens,
  }], { rnd: true }),
  tone: (S, c) => c.call('tone', [{ type: S.wave, f: c.P('f'), f2: c.P('f2'), dur: c.P('dur'), gain: S.vol, attack: c.P('attack') }]),
  burst: (S, c) => c.call('burst', [{
    type: S.ftype, f: c.P('f'), f2: c.P('f2'), q: S.q, dur: c.P('dur'), gain: S.vol, attack: c.P('attack'), rate: S.rate,
  }], { rnd: true }),
};

/** Bausteine: wie oben, dazu span (Länge vor dem Baustein, s; auf der Summe null) und c.room(args) → Name der Raumantwort. */
const filt = (fn) => (x, c) => { for (let i = 0; i < (x.poles === 4 ? 2 : 1); i++) c.call(fn, [{ f: c.P('f'), f2: c.P('f2'), q: x.q }]); };
const FX_BUILD = {
  lp: filt('lp'), hp: filt('hp'), bp: filt('bp'), notch: filt('notch'),
  bell: (x, c) => c.call('bell', [{ f: c.P('f'), q: x.q, db: x.db }]),
  shelf: (x, c) => c.call(x.side === 'high' ? 'hiShelf' : 'loShelf', [{ f: c.P('f'), db: x.db }]),
  adsr: (x, c, span) => c.call('adsr', [{ att: c.P('att'), dec: c.P('dec'), sus: x.sus, rel: c.P('rel') }], { span }),
  decay: (x, c) => c.call('decay', [{ attack: c.P('attack'), tau: c.P('tau') }]),
  env: (x, c) => c.call('env', [x.pts.map(([t, g]) => [c.t(t), g])]),
  fade: (x, c, span) => c.call('fade', [{ inT: c.P('inT'), outT: c.P('outT') }], { span }),
  drive: (x, c) => c.call('drive', [x.k]),
  fold: (x, c) => c.call('fold', [x.k]),
  crush: (x, c) => c.call('crush', [{ bits: x.bits, down: x.down }]),
  clip: (x, c) => c.call('clip', [x.level]),
  comb: (x, c) => c.call('comb', [{ delay: c.P('delay'), fb: x.fb, damp: x.damp }]),
  delay: (x, c) => c.call('delay', [{ time: c.P('time'), fb: x.fb, mix: x.mix, lp: c.P('lp') }]),
  echo: (x, c) => c.call('echo', [{ taps: x.taps.map(([t, g]) => [c.t(t), g]), lp: c.P('lp') }]),
  reverb: (x, c) => {
    const R = ROOMS[x.room];
    const args = R
      ? Object.fromEntries(Object.entries(R).filter(([k]) => k !== 'label' && k !== 'ret').map(([k, v]) => [k, clone(v)]))
      : { len: c.P('len'), dens: [2500, 2500], rt: c.P('rt'), lp: [c.P('tone'), c.f(x.tone / 2)], seed: hashStr('raum.eigen') };
    c.call('convolve', [{ ref: c.room(args), i: c.master ? 'c' : 0 }, { mix: x.mix }]);
  },
  chorus: (x, c) => c.call('chorus', [{ rate: c.P('rate'), depth: c.P('depth'), delay: c.P('delay'), fb: x.fb, mix: x.mix }]),
  speed: (x, c) => c.call('speed', [x.k]),
  reverse: (x, c, span) => c.call('reverse', [], { span }),
  trem: (x, c) => c.call('trem', [{ f: c.P('f'), depth: x.depth, shape: x.shape }]),
  ring: (x, c) => c.call('ring', [{ f: c.P('f'), f2: c.P('f2'), mix: x.mix }]),
  flutter: (x, c) => c.call('flutter', [{ rate: c.P('rate'), depth: x.depth }], { rnd: true }),
  gain: (x, c) => c.call('gain', [10 ** (x.db / 20)]),
  comp: (x, c) => c.call('comp', [{ thr: x.thr, ratio: x.ratio, attack: c.P('attack'), release: c.P('release'), makeup: x.makeup }]),
  limit: (x, c) => c.call('limit', [{ ceil: x.ceil, release: c.P('release') }]),
  dc: (x, c) => c.call('dc', []),
  norm: (x, c) => (c.master ? c.norm(x.peak) : c.call('norm', [x.peak])),
};

/** Werkzeug für die Bausteine einer Schicht oder der Summe. */
function builder({ layer, a, r, w, master, steps, roomPrefix }) {
  let needR = false, rooms = 0, defs = null;
  const c = {
    master, len: 0,
    t: (s) => val(s, 't', w), f: (hz) => val(hz, 'f', w),
    P: (name) => { const d = defs[name]; return val(c.obj[name], VK[varyOf(d)], w); },
    use(obj, params) { c.obj = obj; defs = params; },
    call(fn, args, { rnd = false, span = null, lib = false } = {}) {
      if (rnd) needR = true;
      const s = master ? { op: 'master', layer: null, fn, rnd: rnd ? r : null, args } : { op: 'call', layer, fn, a, rnd: rnd ? r : null, args };
      if (span != null) s.span = span;
      if (lib) s.lib = true;
      steps.push(s);
    },
    room(args) { const to = `${roomPrefix}${++rooms}`; steps.push({ op: 'room', layer, to, args }); return to; },
    norm(peak) { steps.push({ op: 'norm', layer: null, peak }); },
    get needR() { return needR; },
  };
  return c;
}

/** → Programm (siehe Kopf). patch muss normalisiert sein. */
export function compile(patch) {
  const steps = [], layers = [], hear = new Set(audible(patch));
  let k = 0, end = 0;                                              // end: spätestes Ende der hörbaren Schichten (für den Ausklang der Summe)
  for (const L of patch.layers) {
    if (!L.on) continue;
    k++;
    const a = `a${k}`, r = `r${k}`, w = L.vary, body = [];
    const len = srcLen(L), fx = L.fx.filter((x) => x.on), plan = chainPlan(fx, len);
    const c = builder({ layer: L.id, a, r, w, master: false, steps: body, roomPrefix: `q${k}_` });
    c.len = len;
    c.use(L.src, SOURCES[L.src.type].params);
    SRC_BUILD[L.src.type](L.src, c);
    fx.forEach((x, j) => { c.use(x, EFFECTS[x.type].params); FX_BUILD[x.type](x, c, c.t(plan.spans[j])); });
    c.call('fade', [{ outT: 0.003 }]);
    const bufSec = Math.min(LIMITS.len, plan.end);
    steps.push({ op: 'buf', layer: L.id, to: a, sec: val(bufSec, 't', w) });
    if (c.needR) steps.push({ op: 'rng', layer: L.id, to: r, salt: L.id });
    steps.push(...body);
    const times = repTimes(L);
    times.forEach((t, i) => steps.push({ op: 'place', layer: L.id, a, at: val(t, 't', w), gain: val(L.gain * L.rep.gainK ** i, 'g', w), pan: L.pan }));
    layers.push({ id: L.id, name: L.name });
    if (hear.has(L)) for (const t of times) end = Math.max(end, t + bufSec);
  }
  const fx = patch.master.filter((x) => x.on), mp = chainPlan(fx, end), tail = mp.end - end, body = [];
  const c = builder({ layer: null, a: null, r: 'rm', w: 1, master: true, steps: body, roomPrefix: 'qm_' });
  // span auf der Summe nur bei selbsttätiger Länge: Hüllkurven enden mit dem Klang, nicht erst am Ende des Platzes für den Ausklang
  fx.forEach((x, j) => { c.use(x, EFFECTS[x.type].params); FX_BUILD[x.type](x, c, patch.len > 0 ? null : c.t(mp.spans[j])); });
  steps.push({ op: 'sum', layer: null, len: val(patch.len, 't', 1), tail });
  if (c.needR) steps.push({ op: 'rng', layer: null, to: 'rm', salt: 'master' });
  steps.push(...body);
  return {
    format: FORMAT,
    head: {
      ch: patch.ch, n: patch.n, seed: patch.seed, vary: { ...patch.vary }, len: patch.len, peak: patch.peak, dc: patch.dc,
      solo: patch.layers.filter((l) => l.on && l.solo).map((l) => l.id),
    },
    layers, steps,
  };
}

// ---------------------------------------------------------------------------------------------------------------------------
// Rechnen
// ---------------------------------------------------------------------------------------------------------------------------
const ROOM_CACHE = new Map();
function roomOf(K, args) {
  const key = `${K.SR}|${JSON.stringify(args)}`;
  let r = ROOM_CACHE.get(key);
  if (!r) {
    r = K.room(args);
    if (ROOM_CACHE.size >= 24) ROOM_CACHE.delete(ROOM_CACHE.keys().next().value);
    ROOM_CACHE.set(key, r);
  } else { ROOM_CACHE.delete(key); ROOM_CACHE.set(key, r); }
  return r;
}

/** Führt ein Programm aus. → { ch: [Float32Array…], sr, len, peak, layers? } */
export function run(program, K, variant = 0, { solo = null, keepLayers = false } = {}) {
  const h = program.head, sr = K.SR;
  const v = Math.max(0, Math.min(h.n - 1, Math.round(Number(variant) || 0)));
  const V = K.variant(h.seed, v, h.n, h.vary);
  const pick = solo == null ? (h.solo.length ? h.solo : null) : Array.isArray(solo) ? solo : [solo];
  const active = pick ? new Set(pick) : null;
  const vars = Object.create(null), places = [], kept = keepLayers ? [] : null, keptIds = new Set();
  let out = null, c = 0;
  const ev = (x) => {
    if (typeof x !== 'object' || x === null) return x;
    if (Array.isArray(x)) return x.map(ev);
    if (x.k === 'f' && typeof x.v === 'number') return x.v * (1 + (V.fk - 1) * x.w);
    if (x.k === 't' && typeof x.v === 'number') return x.v * (1 + (V.tk - 1) * x.w);
    if (x.k === 'g' && typeof x.v === 'number') return x.v * V.gk ** x.w;
    if (typeof x.ref === 'string') return vars[x.ref][x.i === 'c' ? c : x.i];
    const o = {};
    for (const k in x) o[k] = ev(x[k]);
    return o;
  };
  const invoke = (s, target) => {
    const args = ev(s.args);
    if (s.lib) return s.rnd ? LIB[s.fn](K, target, vars[s.rnd], ...args) : LIB[s.fn](K, target, ...args);
    return s.rnd ? K[s.fn](target, vars[s.rnd], ...args) : K[s.fn](target, ...args);
  };
  const apply = (s, a) => {
    if (s.span == null) return invoke(s, a);
    const m = Math.max(1, Math.min(a.length, Math.round(ev(s.span) * sr)));
    invoke(s, a.subarray(0, m));
    a.fill(0, m);
  };
  for (const s of program.steps) {
    if (s.layer != null && active && !active.has(s.layer)) continue;
    switch (s.op) {
      case 'buf': vars[s.to] = K.buf(Math.min(LIMITS.len, ev(s.sec))); break;
      case 'rng': vars[s.to] = V.rng(s.salt); break;
      case 'room': vars[s.to] = roomOf(K, ev(s.args)); break;
      case 'call': apply(s, vars[s.a]); break;
      case 'place':
        places.push([vars[s.a], ev(s.at), ev(s.gain), s.pan]);
        if (kept && !keptIds.has(s.layer)) { keptIds.add(s.layer); kept.push({ id: s.layer, data: vars[s.a] }); }
        break;
      case 'sum': {
        const len = ev(s.len);
        let L = 0;
        if (len > 0) L = Math.round(len * sr);
        else { for (const [a, at] of places) L = Math.max(L, Math.round(at * sr) + a.length); L += Math.round(s.tail * sr); }
        L = Math.min(Math.round(LIMITS.len * sr), Math.max(Math.round(0.005 * sr), L));
        out = h.ch === 2 ? [new Float32Array(L), new Float32Array(L)] : [new Float32Array(L)];
        const dst = h.ch === 2 ? out : out[0];
        for (const [a, at, gain, pan] of places) K.place(dst, a, { at, gain, pan });
        break;
      }
      case 'master':
        for (c = 0; c < out.length; c++) apply(s, out[c]);
        c = 0;
        break;
      case 'norm': normAll(K, out, s.peak); break;
    }
  }
  for (const x of out) for (let i = 0; i < x.length; i++) if (!Number.isFinite(x[i])) x[i] = 0;   // Sicherung (s. Kopf)
  if (h.dc) for (const x of out) K.dc(x);
  const peak = normAll(K, out, h.peak);
  const res = { ch: out, sr, len: out[0].length / sr, peak };
  if (kept) res.layers = kept;
  return res;
}
/** Gemeinsame Spitze aller Kanäle; peak > 0: alle Kanäle mit demselben Faktor darauf bringen. → Spitze vorher */
function normAll(K, out, peak) {
  let p = 0;
  for (const x of out) p = Math.max(p, K.peak(x));
  if (peak > 0 && p > 0) for (const x of out) K.gain(x, peak / p);
  return p;
}

/** normalize + compile + run. K: eigener Rechenkern (sonst einer je sr, zwischengespeichert). */
export function renderPatch(patch, { variant = 0, K = null, sr = KSR, solo = null, keepLayers = false } = {}) {
  return run(compile(normalize(patch)), K || kOf(sr), variant, { solo, keepLayers });
}

// ---------------------------------------------------------------------------------------------------------------------------
// Tonfolgen
// ---------------------------------------------------------------------------------------------------------------------------
const TONE_DEF = { type: 'sine', f: 440, f2: 0, dur: 0.12, vol: 0.2, attack: 0.004, when: 0 };

/** Tonfolge [{ type, f, f2, dur, vol, attack, when }] → Patch: je Ton eine Schicht der Art tone, ohne Normieren und ohne Streuung. */
export function tonesToPatch(tones, name = 'Tonfolge') {
  const list = Array.isArray(tones) ? tones.filter(isObj).slice(0, LIMITS.layers) : [];
  return normalize({
    format: FORMAT, name, cat: 'ui', len: 0, ch: 1, n: 1, seed: 1, vary: { pitch: 0, time: 0, gain: 0 }, peak: 0, dc: false, master: [],
    layers: list.map((t, i) => {
      const x = { ...TONE_DEF, ...t };
      return {
        id: `l${i + 1}`, name: `Ton ${i + 1}`, at: Math.max(0, toNum(x.when) || 0), len: 0.3, gain: 1, pan: 0, vary: 1, fx: [],
        src: { type: 'tone', wave: x.type, f: x.f, f2: x.f2 || 0, dur: x.dur, vol: x.vol, attack: x.attack },
      };
    }),
  });
}

/**
 * Patch → Tonfolge oder null. Nur, wenn jede hörbare Schicht die Art tone hat und keine Bausteine, die Summe keine Kette und der Patch
 * nicht normiert (peak 0). Pegel und Wiederholungen der Schicht werden in vol und when eingerechnet.
 */
export function patchToTones(patch) {
  const p = normalize(patch), on = p.layers.filter((l) => l.on);
  if (!on.length || p.master.length || p.peak !== 0) return null;
  if (on.some((l) => l.src.type !== 'tone' || l.fx.length)) return null;
  const tones = [];
  for (const L of on) {
    repTimes(L).forEach((t, i) => {
      const S = L.src;
      tones.push({ type: S.wave, f: S.f, f2: S.f2, dur: S.dur, vol: S.vol * L.gain * L.rep.gainK ** i, attack: S.attack, when: t });
    });
  }
  return tones;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Mutieren
// ---------------------------------------------------------------------------------------------------------------------------
/** Zahl um ±amount ihres Bereichs versetzen; Frequenzen, Zeiten und log-Regler im Logarithmus. 0 bei zero bleibt 0. */
function jitter(d, v, amount, rnd) {
  if (d.zero !== undefined && v === 0) return v;
  const r = rnd() * 2 - 1;
  if (d.kind === 'gain') return v > 0 ? v * 10 ** ((r * amount * 24) / 20) : v;   // Pegel: Bereich 24 dB
  const logish = d.scale === 'log' || d.kind === 'freq' || d.kind === 'time';
  if (logish && v > 0) {
    const lo = d.min > 0 ? d.min : d.max * 1e-3;
    return Math.exp(Math.log(v) + r * amount * Math.log(d.max / lo));
  }
  if (logish && v <= 0) return v;
  return v + r * amount * (d.max - d.min);
}
/** Spalte einer Tabelle als ParamDef für jitter: Zeiten wie kind 'time' (im Logarithmus), sonst wie ein Regler. */
const colDef = (c) => ({ kind: c.unit === 's' || c.unit === 'ms' ? 'time' : 'unit', ...c });
/**
 * Hüllkurve aus Punkten: Zeiten relativ versetzen (bis ×4^±amount, t = 0 bleibt), Reihenfolge erhalten, nicht über die späteste
 * Zeit hinaus; Pegel wie ein Pegel (±24·amount dB), der lauteste Punkt bleibt, wo er ist. So bleibt die Form der Hüllkurve erkennbar.
 */
function mutatePoints(rows, d, amount, rnd) {
  const [ct, cv] = d.cols;
  const tMax = Math.max(0, ...rows.map((r) => r[0]));
  const top = rows.reduce((m, r, i) => (r[1] > rows[m][1] ? i : m), 0);
  let prev = 0;
  return rows.map(([t, v], i) => {
    let nt = t > 0 ? t * Math.exp((rnd() * 2 - 1) * amount * Math.log(4)) : 0;
    nt = Math.min(tMax, ct.max, Math.max(prev, nt));
    prev = nt;
    const nv = i === top ? v : Math.min(cv.max, Math.max(cv.min, v * 10 ** (((rnd() * 2 - 1) * amount * 24) / 20)));
    return [nt, nv];
  });
}
function mutateParams(obj, defs, amount, rnd) {
  for (const [k, d] of Object.entries(defs)) {
    if (NUM_KINDS.has(d.kind)) obj[k] = jitter(d, obj[k], amount, rnd);
    else if (d.kind === 'points') obj[k] = mutatePoints(obj[k], d, amount, rnd);
    else if (d.rows) obj[k] = obj[k].map((row) => row.map((x, j) => jitter(colDef(d.cols[j]), x, amount, rnd)));
  }
}

/**
 * → neuer Patch: die Zahlen der Quellen und Bausteine (Schichten und Summe) sowie Pegel und Seite der Schichten um ±amount
 * (0 … 1) ihres Bereichs versetzt. Zeitlicher Aufbau (Einsatz, Länge, Wiederholungen), Arten, Schalter und Summe bleiben.
 * rnd: () → 0 … 1 (Vorgabe Math.random). amount 0 ändert nichts.
 */
export function mutate(patch, amount = 0.15, rnd = Math.random) {
  const p = normalize(patch);
  if (!(amount > 0)) return p;
  for (const L of p.layers) {
    mutateParams(L.src, SOURCES[L.src.type].params, amount, rnd);
    for (const x of L.fx) mutateParams(x, EFFECTS[x.type].params, amount, rnd);
    L.gain = jitter(LAYER.gain, L.gain, amount, rnd);
    L.pan = jitter(LAYER.pan, L.pan, amount, rnd);
  }
  for (const x of p.master) mutateParams(x, EFFECTS[x.type].params, amount, rnd);
  return normalize(p);
}
