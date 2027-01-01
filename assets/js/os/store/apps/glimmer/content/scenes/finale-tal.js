// finale-tal.js — Glimmertal: Das Tal leuchtet (S25), nach der letzten Gabe (finale.gabe), unmittelbar vor dem Abspann. Format: technik.md 17.2.
//
// Höhepunkt der Geschichte: Das Licht verlässt die Krone, fällt durch die Wolken und läuft durch die Wurzeln in jedes Gebiet, ins Dorf und
// zuletzt an die eigene Haustür. Jedes Gebiet antwortet mit seinem Wächter, seiner Farbe und dem Klang seiner Gabe. Schnitte statt eines
// Flugs, weil das Spiel etwa sechs Teilstücke weit zeichnet. Musik ist von Anfang an die des Abspanns, sie läuft über das Ende hinweg.
// Orte nur über Anker: In älteren Welten liegen die Gebiete woanders. Lichtwege zwischen zwei Orten gibt es deshalb nur von Anker zu Anker.
import { TRUNK_VEINS } from '../places/himmelsinseln.js';

const ab = (anker) => (x, y, z) => [anker, [x, y, z]];
const herz = ab('herz'), wald = ab('altwald/waechter'), see = ab('spiegelsee/waechter'), berg = ab('kammgebirge/waechter'), ader = ab('kammgebirge/erzader'), moor = ab('daemmermoor/waechterin'), markt = ab('lindhain/market'), hof = ab('weidenhang/path.start');
const HOF = 'weidenhang/path.start';
const GOLD = [255, 214, 110], LAUB = [190, 245, 140], WASSER = [140, 215, 255], FELS = [140, 255, 230], MOOR = [255, 240, 150];
const strom = (at, via, to, more = {}) => ({ kind: 'lichtstrom', at, via, to, time: 2.6, color: GOLD, ...more });
/** Glimmererz, das im Fördergang aus dem Fels tritt: Zellen beider Wände und der Decke, relativ zu kammgebirge/erzader. */
const ERZ = [[0, 1, -2], [1, 2, -2], [2, 1, -2], [3, 1, -2], [3, 2, -2], [4, 0, 2], [5, 2, -2], [2, 2, 2], [5, 1, -2], [1, 0, 2], [6, 1, -2], [0, 2, 2], [6, 0, 2],
  [1, 1, 2], [2, 4, 0], [3, 1, 2], [4, 4, 1], [4, 2, 2], [5, 4, -1], [6, 2, 2], [7, 4, 0], [8, 4, 1], [8, 1, -2], [3, 4, -1]];
/** Adern des Leuchtbaums von der Krone zum Boden: Sie leuchten in der Welt schon und erwachen im Bild mit dem Licht, das hinabläuft. */
const ADERN = TRUNK_VEINS.map((c) => [...c]).sort((a, b) => b[1] - a[1]);
/** Lichtader zwischen zwei Orten, leicht gebogen: [seitlich, längs] verschiebt ihre Mitte. */
const aderZwischen = (von, bis, [x, z], more = {}) => strom([von, [0, 1.2, 0]], [[[von, bis], [x, 2.4, z]]], [bis, [0, 1.2, 0]], { size: 3, ...more });
const wolken = (ort, count, radius, size = 4.6) => ({ kind: 'wolken', at: ort, radius, count, size, color: [150, 160, 200] });
const funken = (ort, radius, count, color, more = {}) => ({ kind: 'funken', at: ort, radius, count, color, size: 1.6, ...more });

export default {
  id: 'finale.tal', name: 'Das Tal leuchtet', place: 'himmelsinseln', after: { scene: 'finale.gabe' }, start: 'blende', end: 'blende', alone: true, wide: true,
  cast: {
    ich: { at: herz(-0.95, -1, 1.3), face: 'herz' }, du: { at: herz(0.95, -1, 1.3), face: 'herz' },
    wurzelwaechter: { at: 'altwald/waechter', face: -90, gesture: 'schlafen' }, schleusenwaechter: { at: 'spiegelsee/waechter', face: 0, gesture: 'schlafen' },
    steinwaechter: { at: 'kammgebirge/waechter', face: 0, gesture: 'schlafen' }, moorwaechterin: { at: 'daemmermoor/waechterin', face: 0, gesture: 'schlafen' },
    hedda: { at: markt(-1.2, 0, 1.4), face: markt(1, 0, 4) }, pim: { at: markt(1.6, 0, 2.6), face: markt(0, 0, 0) }, mira: { at: markt(-0.8, 0, -1.6), face: markt(0, 0, 0) }, gerda: { at: markt(-3.4, 0, 0.4), face: markt(0, 0, 0) },
    brannik: { at: markt(4.6, 0, -2.4), face: markt(0, 0, 0) }, lotte: { at: markt(3.1, 0, 2.3), face: markt(0, 0, 0) }, ole: { at: markt(1, 0, -3), face: markt(0, 0, 0) }, jorin: { at: markt(-5.4, 0, -1.2), face: markt(0, 0, 0) },
    rosweth: { at: markt(-1.4, 0, -4.4), face: markt(0, 0, 0) }, anselm: { at: markt(-3.4, 0, 3), face: markt(0, 0, 0) }, selma: { at: markt(2.8, 0, -4.6), face: markt(0, 0, 0) }, fabius: { at: markt(-5.6, 0, 2.6), face: markt(0, 0, 0) },
  },
  sky: { hour: 21.6 }, weather: 'sun', music: 'abspann',
  blocks: { erz: { at: 'kammgebirge/erzader', cells: ERZ }, adern: { at: 'herz', cells: ADERN, only: 'block.crown_glow', show: 'block.crown_dim' } },
  props: { stein: { kind: 'glimmstein', at: herz(0, 1.5, 0), size: 0.85, glow: 1.2, turn: 20 } },
  beats: [
    // 0 · Das Herz schlägt, und das Licht läuft den Stamm hinab
    { camera: { shot: 'fahrt', from: herz(0.6, 0.8, 5), to: herz(1.6, 1.4, 7), look: herz(0, 0.9, 0), time: 3.4 }, props: { stein: { glow: 1.9 } }, light: { at: herz(0, 1.5, 0), radius: 12, strength: 1, time: 1.4 }, sound: [{ name: 'scene.deepbell', start: 0.4, gain: 0.5 }, { name: 'scene.deepbell', start: 1.8, gain: 0.6 }],
      gesture: { ich: { kind: 'startle', start: 1.9 }, du: { kind: 'startle', start: 2 } }, particles: funken(herz(0, -0.6, 0), 2.4, 40, GOLD) },
    { camera: { shot: 'fahrt', from: herz(-7, 0.4, 9), to: herz(-6, -13, 10), look: herz(0, 0, 0), lookTo: herz(0, -17, 0), time: 4.6, ease: 'an', free: true }, props: { stein: { glow: 1.4 }, stamm: strom(herz(0, 0.9, 0.7), [herz(0.3, -6, 3.2), herz(-0.4, -13, 3.2)], herz(0, -26, 3.6), { time: 4.2, ease: 'an', size: 1.8 }) },
      build: { adern: { time: 3.4, start: 0.5, order: 'liste' } },
      sound: { name: 'story.gift', start: 0.3 }, particles: [wolken(herz(0, -19, 0), 90, 36), funken(herz(0, -8, 0), 3, 40, GOLD, { size: 2.4 })], light: { at: herz(0, -2, 1), radius: 12, strength: 1 } },
    // 1 · Altwald
    { camera: { shot: 'fahrt', from: wald(11.5, 3.4, 1.4), to: wald(7.4, 2.4, 0.4), look: wald(1, 0.6, 0), lookTo: wald(0, 1.5, 0), time: 4.8 }, fade: { to: 'weiss', time: 0.8 }, props: { stamm: null, wald: strom(wald(16, 0.12, 0.4), [wald(9, 0.12, -0.5), wald(4, 0.12, 0.4)], wald(0.6, 0.12, 0), { color: LAUB }), waldl: strom(wald(1, 0.12, 0), [wald(0, 0.14, -1.6)], wald(-1.4, 3, -1.2), { start: 2.2, time: 1.6, color: LAUB, size: 0.7 }), waldr: strom(wald(1, 0.12, 0), [wald(0, 0.14, 1.6)], wald(-1.4, 3, 1.2), { start: 2.2, time: 1.6, color: LAUB, size: 0.7 }) },
      gesture: { wurzelwaechter: { kind: 'aufrichten', start: 2.3 } }, sound: [{ name: 'gift.form', start: 0.3 }, { name: 'scene.birds', start: 2.4 }], light: { at: wald(0.5, 1.4, 0), radius: 10, strength: 1, start: 1.8, time: 1 }, particles: funken(wald(0, 0, 0), 5, 60, LAUB, { start: 2 }) },
    // 2 · Spiegelsee
    { camera: { shot: 'fahrt', from: see(8.4, 4.6, -11), to: see(6.4, 3.4, -9), look: see(0, -1, -4), lookTo: see(0, 0.8, 0), time: 4.8 }, props: { wald: null, waldl: null, waldr: null, seea: strom(see(-6, -1.9, -7), [see(-5, -1.9, -3), see(-3, -1.9, 1)], see(0, -1.9, 3), { color: WASSER }), seeb: strom(see(6, -1.9, -7), [see(5, -1.9, -3), see(3, -1.9, 1)], see(0, -1.9, 3), { color: WASSER, start: 0.3 }), fische: { kind: 'fisch', mode: 'springen', at: see(4, -2, -4), count: 6, radius: 2.6 } },
      gesture: { schleusenwaechter: { kind: 'aufrichten', start: 2 } }, sound: [{ name: 'gift.water', start: 0.2 }, { name: 'scene.deepbell', start: 1.8, gain: 0.8 }], light: { at: see(0, -1, -1), radius: 12, strength: 1, start: 1.4, time: 1 }, particles: funken(see(0, -2, -2), 6, 60, WASSER, { start: 1.2 }) },
    // 3 · Kammgebirge: Im Fördergang tritt Glimmer aus dem Fels, dann die Halle
    { camera: { shot: 'fahrt', from: ader(-1.4, 1.6, 0.8), to: ader(0.4, 1.5, 0.6), look: ader(8, 1.5, -0.2), time: 3 }, props: { seea: null, seeb: null, fische: null, berg: strom(ader(-1.4, 0.12, 0), [ader(3, 0.12, 0.3)], ader(9, 0.12, 0), { color: FELS, time: 2.4 }) },
      build: { erz: { time: 2.2, start: 0.3, order: 'liste', to: 'block.ore_glimmer' } }, sound: { name: 'gift.stone', start: 0.1 }, light: { at: ader(4, 1.4, 0), radius: 11, strength: 1, start: 0.3, time: 1.6 }, particles: funken(ader(4, -0.3, 0), 3, 40, FELS, { size: 1, start: 0.6 }) },
    { camera: { shot: 'fahrt', from: berg(3.6, 3.4, -2.3), to: berg(2.4, 2.3, -2.7), look: berg(0, 1, -0.6), lookTo: berg(0, 1.5, 0), time: 3.8 }, weather: { kind: 'fog', strength: 1 }, props: { berg: strom(berg(0, 0.12, -6), [berg(0.3, 0.12, -3)], berg(0, 0.12, -0.8), { color: FELS, time: 1.4 }) },
      gesture: { steinwaechter: { kind: 'aufrichten', start: 1.1 } }, sound: { name: 'scene.rock', start: 1, gain: 0.4 }, light: { at: berg(0, 1.6, -1.4), radius: 11, strength: 1, start: 0.6, time: 1 }, particles: funken(berg(0, 0, 0.4), 3, 40, FELS, { start: 0.8, size: 1 }) },
    // 4 · Dämmermoor: Der Nebel reißt auf
    { camera: { shot: 'fahrt', from: moor(5.6, 3.6, -1.6), to: moor(3.4, 2.4, -2.1), look: moor(0, 0.8, -1), lookTo: moor(0, 1.7, 0), time: 5 }, weather: { kind: 'fog', strength: 0.1, time: 4 }, props: { berg: null, moor: strom(moor(0, 0.12, -6), [moor(0.5, 0.12, -3), moor(-0.4, 0.12, -1.6)], moor(0, 0.12, -0.7), { color: MOOR, start: 0.4 }) },
      gesture: { moorwaechterin: { kind: 'aufrichten', start: 2 } }, sound: { name: 'gift.light', start: 0.4 }, light: { at: moor(0, 1.6, -1.4), radius: 13, strength: 1, start: 1.6, time: 1.2 }, particles: funken(moor(-1, -0.6, 1), 7, 90, MOOR, { start: 0.6, size: 1.8 }) },
    // 5 · Lindhain
    { camera: { shot: 'fahrt', from: markt(2.6, 7, 12.5), to: markt(0.6, 4.2, 9), look: markt(0, 0, 0), lookTo: markt(-0.4, 0.8, 0), time: 5.5 }, weather: 'sun', props: { moor: null, dorfa: strom('lindhain/spawn.1', [markt(5, 0.12, 6)], markt(0.4, 0.12, 0.8), { time: 2 }), dorfb: strom(markt(0.4, 0.12, 0.8), [markt(-6, 0.12, 0)], markt(-14, 0.12, 1), { start: 2, time: 1.8, size: 0.8 }), dorfc: strom(markt(0.4, 0.12, 0.8), [markt(3, 0.12, 2.9), markt(7.4, 0.12, 2.9), markt(9, 0.12, 0.4)], markt(16, 0.12, 0), { start: 2, time: 1.8, size: 0.8 }), dorfd: strom(markt(0.4, 0.12, 0.8), [markt(0, 0.12, -6)], markt(0, 0.12, -12), { start: 2, time: 1.8, size: 0.8 }) },
      gesture: { pim: { kind: 'startle', start: 1.7 }, hedda: { kind: 'startle', start: 1.9 }, gerda: { kind: 'startle', start: 2.1 }, mira: { kind: 'startle', start: 2.4 }, brannik: { kind: 'startle', start: 2 }, lotte: { kind: 'startle', start: 2.2 } }, sound: [{ name: 'story.step', start: 1.8 }, { name: 'scene.bell', start: 3.4, gain: 0.7 }],
      light: { at: markt(0.4, 1.4, 0.8), radius: 13, strength: 1, start: 1.6, time: 1.2 }, particles: funken(markt(0, 0, 0), 8, 80, GOLD, { start: 1.8 }) },
    { say: 'pim', text: 'Hedda! Der Boden leuchtet! Unter meinen Füßen!', camera: { shot: 'nah', on: 'pim' }, face: { pim: 'hedda', hedda: 'pim' }, particles: funken(markt(1.6, -0.6, 2.6), 3, 24, GOLD, { size: 1 }) },
    { say: 'hedda', text: 'Das sind die Wurzeln, Pim. Und da oben, das sind die beiden.', camera: { shot: 'nah', on: 'hedda' }, face: { hedda: 'pim', pim: 'hedda' }, particles: funken(markt(-1.2, -0.6, 1.4), 3, 24, GOLD, { size: 1 }) },
    { camera: { shot: 'fahrt', from: markt(-0.9, 2, 9.6), to: markt(-0.6, 1.7, 8.4), look: markt(-0.4, 1.8, 0), time: 3.8 }, face: Object.fromEntries(['hedda', 'pim', 'mira', 'gerda', 'brannik', 'lotte', 'ole', 'jorin', 'rosweth', 'anselm', 'selma', 'fabius'].map((id) => [id, 180])), sound: { name: 'scene.bell', start: 0.3, gain: 0.8 },
      gesture: { pim: 'dance', hedda: { kind: 'wave', start: 0.4 }, mira: { kind: 'wave', start: 1 }, gerda: { kind: 'laugh', start: 0.6 }, brannik: { kind: 'wave', start: 0.7 }, lotte: { kind: 'heart', start: 0.5 }, ole: { kind: 'wave', start: 1.2 }, jorin: { kind: 'nod', start: 0.9 }, rosweth: { kind: 'wave', start: 0.3 }, anselm: { kind: 'laugh', start: 1 }, selma: { kind: 'wave', start: 0.8 }, fabius: 'dance' },
      particles: funken(markt(0, 0, -1), 8, 90, GOLD) },
    // 6 · Der eigene Hof
    { text: 'Zuletzt läuft es den Hofweg hinauf, bis vor eure Tür.', camera: { shot: 'fahrt', from: hof(9, 5, 12), to: hof(5, 3, 8.4), look: hof(3, -0.4, 3), lookTo: hof(0, 0.2, 0), time: 6.5 }, props: { dorfa: null, dorfb: null, dorfc: null, dorfd: null, hof: strom('weidenhang/path.end', [hof(8, 0.12, 5)], hof(0, 0.12, -0.4), { time: 4 }) },
      light: { at: hof(0, 1.4, 0.4), radius: 11, strength: 1, start: 3, time: 1.4 }, sound: { name: 'story.step', start: 3.4, gain: 0.7 }, particles: funken(hof(0, 0, 2), 7, 60, GOLD, { start: 3 }) },
    // 7 · Das ganze Tal: Lichtadern von Ort zu Ort
    { camera: { shot: 'fahrt', from: hof(1, 26, 38), to: hof(5, 42, 48), look: hof(-2, 0, 0), lookTo: hof(-1, 0, -6), time: 7, free: true }, sound: { name: 'story.chapter', start: 0.4 },
      props: { hof: null, dorfa: aderZwischen(HOF, 'lindhain/spawn.1', [5, 0]), dorfb: aderZwischen('lindhain/spawn.1', 'lindhain/market', [2, 3], { start: 1.4 }), wald: aderZwischen(HOF, 'altwald/eingang', [0, 5]), waldl: aderZwischen('altwald/eingang', 'altwald/waechter', [0, -3], { start: 1.4 }), seea: aderZwischen(HOF, 'spiegelsee/eingang', [-6, 0]), seeb: aderZwischen('spiegelsee/eingang', 'spiegelsee/waechter', [3, 0], { start: 1.4 }),
        berg: aderZwischen(HOF, 'kammgebirge/eingang', [5, -4]), bergb: aderZwischen(HOF, 'korb-tal', [3, 6]), moor: aderZwischen(HOF, 'daemmermoor/eingang', [-4, -4]), moorb: aderZwischen('daemmermoor/eingang', 'daemmermoor/waechterin', [4, 2], { start: 1.4 }) },
      light: [HOF, 'lindhain/market', 'spiegelsee/eingang', 'altwald/eingang'].map((ort, i) => ({ at: [ort, [0, 5, 0]], radius: 24, strength: 0.9, start: 0.3 + i * 0.5, time: 1.4 })), particles: [funken(hof(0, 1, -4), 34, 170, GOLD, { size: 5 }), wolken(hof(-4, 34, 6), 12, 30, 3)] },
    // 8 · Die beiden am Rand der Krone
    { text: 'Irgendwo dort unten leuchtet jetzt ein Fenster. Es ist eures.', camera: { shot: 'fahrt', from: herz(-1.4, 1.3, 0.3), to: herz(-2, 1.1, 0.15), look: herz(-9, -2.7, 0), time: 6 }, props: { dorfa: null, dorfb: null, wald: null, waldl: null, seea: null, seeb: null, berg: null, bergb: null, moor: null, moorb: null }, show: { ich: { at: herz(-4.2, -1, 0.55), face: 90 }, du: { at: herz(-4.2, -1, -0.55), face: 90 } }, gesture: { ich: 'sit', du: 'sit' },
      light: { at: herz(-12, -16, 0), radius: 24, strength: 1 }, particles: [wolken(herz(-28, -18, 0), 110, 40), funken(herz(-12, -5, 0), 9, 70, GOLD, { size: 2.4 })] },
    { camera: { shot: 'fahrt', from: herz(-8, 0.6, 0.8), to: herz(-7.4, 0.5, 0), look: herz(-4.2, 0.1, 0), time: 4.4 }, face: { ich: 'du', du: 'ich' }, show: { ich: herz(-3.4, -1, 0.5), du: herz(-3.4, -1, -0.5) }, gesture: { ich: 'hug', du: 'hug' }, light: { at: herz(-3, 1, 0), radius: 9, strength: 0.9 }, particles: { kind: 'blueten', at: herz(-3.4, -1, 0), radius: 3, count: 24, color: GOLD } },
    // 9 · Die Kamera lässt sie zurück, die Krone leuchtet über den Wolken
    { camera: { shot: 'fahrt', from: herz(-11, 2, 3), to: herz(-34, 9, 24), look: herz(-2, 2, 0), lookTo: herz(0, 4, 0), time: 8, free: true }, face: { ich: 90, du: 90 }, gesture: { ich: 'sit', du: 'sit' }, title: { text: 'Das Tal leuchtet', start: 1.8, time: 5.4, low: true }, light: { at: herz(-3, 2, 0), radius: 14, strength: 1 },
      particles: [wolken(herz(0, -20, 0), 130, 46), funken(herz(0, 0, 0), 12, 120, GOLD, { size: 3 })], fade: { to: 'zu', start: 6.6, time: 1.8 } },
  ],
};
