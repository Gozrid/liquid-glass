// glimmstein.js — Glimmertal: Der Glimmstein zerspringt (S06), nach prolog/glimmerfaden. Format: technik.md 17.2.
//
// Nacht vor dem Hofhaus. Der Stein bricht, in jeder Hälfte bleibt ein Licht. Halten beide ihre Hälfte nah aneinander, spannt sich der Faden.
// Der erste Abend: Beet, Lindhain (S07) und Heddas Auftrag liegen hinter ihnen (Korrektur G6). In älteren Welten kam sie vor S07, deshalb
// setzt sie nichts daraus voraus.

const at = (x, y, z) => ['path.start', [x, y, z]];
const STEIN = at(0, 0.45, 2.4), MITTE = at(0, 1.15, 2.4), LINKS = at(-0.58, 1.15, 2.4), RECHTS = at(0.58, 1.15, 2.4);

export default {
  id: 'prolog.glimmstein', name: 'Der Glimmstein zerspringt', place: 'weidenhang', after: { chapter: 'prolog', step: 'glimmerfaden' }, start: 'blende', end: 'blende', alone: true,
  cast: { ich: { at: at(-1.25, 0, 2.4), face: STEIN, gesture: 'sit' }, du: { at: at(1.25, 0, 2.4), face: STEIN, gesture: 'sit' } },
  sky: { hour: 22.6 }, weather: 'sun', music: 'hof',
  props: { stein: { kind: 'glimmstein', at: STEIN, size: 0.8, glow: 1, turn: 10 } },
  beats: [
    // Nacht am Hof, beide sitzen beim Stein
    { camera: { shot: 'fahrt', from: at(9, 5.5, 14), to: at(3.4, 2.4, 8), look: at(0, 1.4, 1), lookTo: STEIN, time: 5.5 }, light: { at: STEIN, radius: 7, strength: 0.9 }, particles: { kind: 'funken', at: at(0, 0.3, 3), radius: 5, count: 26, color: [190, 230, 140] } },
    // Er glüht auf, dann der Riss
    { camera: { shot: 'fahrt', from: at(0.7, 1.9, 7.2), to: at(0.3, 1.6, 6.1), look: at(0, 0.9, 2.4), time: 2, shake: { strength: 0.5, start: 0.9, time: 1.2 } }, music: 'still', props: { stein: { glow: 1.8, turn: 70 } }, light: { at: STEIN, radius: 9, strength: 1, time: 1.6 },
      sound: [{ name: 'scene.rock', gain: 0.25 }, { name: 'scene.shatter', start: 1.6 }], gesture: { ich: { kind: 'startle', start: 1 }, du: { kind: 'startle', start: 1.15 } }, fade: { to: 'weiss', start: 1.6, time: 0.5 } },
    // Dunkel. Zwei Hälften liegen im Gras
    { camera: { shot: 'fest', at: at(0.3, 1.6, 6.1), look: at(0, 0.9, 2.4) }, props: { stein: null, links: { kind: 'glimmhaelfte', mode: 'links', at: at(-0.12, 0.45, 2.4), to: at(-0.5, 0.3, 2.45), size: 0.8, glow: 0.3, time: 0.5, ease: 'aus' }, rechts: { kind: 'glimmhaelfte', mode: 'rechts', at: at(0.12, 0.45, 2.4), to: at(0.5, 0.3, 2.35), size: 0.8, glow: 0.3, time: 0.5, ease: 'aus' } },
      light: { at: STEIN, radius: 5, strength: 0.35 }, particles: { kind: 'splitter', at: STEIN, count: 40, color: [255, 214, 130], size: 0.7, time: 1.5 }, time: 2.4 },
    { text: 'Der Glimmstein zerbricht. In jeder Hälfte bleibt ein Licht.', camera: { shot: 'fahrt', from: at(0.2, 1.5, 6), to: at(0, 1.3, 5.5), look: at(0, 0.55, 2.4), time: 4 }, gesture: { ich: 'kneel', du: { kind: 'kneel', start: 0.3 } },
      props: { links: { glow: 0.9 }, rechts: { glow: 0.9 } }, light: { at: STEIN, radius: 5, strength: 0.6, time: 1.5 } },
    // Jede nimmt ihre Hälfte und kommt näher
    { camera: { shot: 'fahrt', from: at(2, 1.9, 6.4), to: at(0.8, 1.8, 6.2), look: MITTE, time: 2.4 }, gesture: { ich: 'carry', du: 'carry' }, move: { ich: { to: STEIN, near: 1.05, start: 0.9, time: 1.3 }, du: { to: STEIN, near: 1.05, start: 0.9, time: 1.3 } },
      props: { links: { to: LINKS, time: 1.2 }, rechts: { to: RECHTS, time: 1.2 } }, light: { at: MITTE, radius: 5, strength: 0.6, time: 1 } },
    { text: 'Kommen sich die Hälften nah, spannt sich ein Faden.', camera: { shot: 'fahrt', from: at(0.8, 1.8, 6.2), to: at(0, 1.7, 5.7), look: MITTE, time: 4 }, thread: { ich: RECHTS, du: LINKS }, sound: { name: 'story.gift', gain: 0.8 }, props: { links: { glow: 0.8 }, rechts: { glow: 0.8 } },
      light: { at: MITTE, radius: 8, strength: 1, time: 1.5 }, particles: { kind: 'funken', at: at(0, 1.5, 2.4), radius: 1.3, count: 22 }, music: 'ort' },
    // Der Faden leuchtet über dem Hof
    { camera: { shot: 'umkreisen', around: ['ich', 'du'], von: 40, angle: 100, distance: 4.4, height: 2.2, look: at(0, 1.4, 2.4), time: 7 }, title: { text: 'Glimmerfaden', sub: 'Er verbindet euch', low: true, start: 0.6, time: 5 },
      particles: { kind: 'funken', at: at(0, 1.4, 2.4), radius: 3, count: 50 } },
  ],
};
