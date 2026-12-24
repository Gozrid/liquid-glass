// neben-gerda.js — Glimmertal: Die Geschichte am Herd (S38), Schluss von Gerdas Nebengeschichte. Format: technik.md 17.2.
//
// Beide erzählen, und über dem Topf steht im Dampf, wovon. Dann sind die Schalen leer, und Gerda darf fragen. Bilder und Schalen gibt es nur hier.

const at = (x, y, z) => ['work.gerda', [x, y, z]];
const DAMPF = at(0, 2.05, 1), TOPF = at(0, 1, 1);
const glut = (count) => ({ kind: 'funken', at: at(0, 1.2, 1), radius: 0.7, count, color: [255, 190, 110] });
const plaetze = { ich: [-1.75, 0.1], du: [-1.35, -0.95], jorin: [1.75, 0.1], hedda: [1.35, -0.95] };
const schale = (id, mode) => ({ kind: 'schale', at: at(plaetze[id][0] * 0.68, 0, plaetze[id][1] * 0.6 + 0.2), ...(mode ? { mode } : {}) });
const figur = (id) => ({ at: at(plaetze[id][0], 0, plaetze[id][1]), face: TOPF, gesture: 'sit' });
const HERD = { at: at(0, 1.3, 0.3), radius: 7, strength: 0.85 };

export default {
  id: 'neben.gerda', name: 'Die Geschichte am Herd', place: 'lindhain', after: { side: 'gerda' }, start: 'blende', end: 'blende',
  cast: { ich: figur('ich'), du: figur('du'), jorin: figur('jorin'), hedda: figur('hedda'), gerda: { at: at(1, 0, 1.8), face: TOPF } },
  sky: { hour: 21.6 }, weather: 'sun', music: 'still',
  props: { topf: { kind: 'schale', at: TOPF, size: 2, yaw: 180 }, s1: schale('ich'), s2: schale('du'), s3: schale('jorin'), s4: schale('hedda') },
  beats: [
    { text: '„… also, zuerst war da der Ballon. Und dann war da kein Ballon mehr.“', camera: { shot: 'fahrt', from: at(0.3, 2.1, -5), to: at(0.2, 1.9, -4.2), look: at(0, 1.08, 0.8), time: 5 }, light: HERD, particles: glut(8),
      props: { bild: { kind: 'kleinerballon', at: at(-0.7, 2.2, 1), to: at(0.5, 1.6, 1), via: [at(-0.1, 2.7, 1)], size: 0.6, start: 0.4, time: 4, ease: 'an' } }, gesture: { ich: 'sit', du: 'sit' } },
    { text: '„Dann sprang der Stein entzwei. Und jetzt ist er wieder ganz!“', camera: { shot: 'fahrt', from: at(-0.6, 1.8, -3.2), to: at(-0.4, 1.75, -2.8), look: at(0.1, 1.4, 1), time: 4 }, particles: glut(16), sound: { name: 'story.gift', start: 2.2, gain: 0.7 }, light: { ...HERD, strength: 1, time: 2 },
      props: { bild: null, links: { kind: 'glimmhaelfte', mode: 'links', at: at(-0.9, 2, 1), to: DAMPF, start: 0.3, time: 2, size: 0.8, glow: 1 }, rechts: { kind: 'glimmhaelfte', mode: 'rechts', at: at(0.9, 2, 1), to: DAMPF, start: 0.3, time: 2, size: 0.8, glow: 1 } } },
    // Die Schalen sind leer
    { say: 'gerda', text: 'Leer. Dann darf ich jetzt fragen. Wer von euch hat beim Wächter gezögert?', camera: { shot: 'fahrt', from: at(-0.3, 1.5, -1.5), to: at(-0.1, 1.5, -1.1), look: at(0.95, 1.28, 1.8), time: 4 }, light: HERD, particles: glut(5), face: { gerda: ['ich', 'du'] },
      props: { links: null, rechts: null, s1: { mode: 'leer' }, s2: { mode: 'leer' }, s3: { mode: 'leer' }, s4: { mode: 'leer' } } },
    // Keine Antwort ist auch eine
    { camera: { shot: 'fest', at: at(0.4, 1.25, 0.3), look: at(-1.55, 0.95, -0.42) }, face: { ich: 'du', du: 'ich' }, time: 2.6 },
    { say: 'gerda', text: 'Aha. Ich verrate es keinem.', camera: { shot: 'fahrt', from: at(0.2, 1.9, -4), to: at(0.3, 2, -4.8), look: at(0, 0.98, 0.8), time: 4 }, music: 'lindhain', gesture: { gerda: { kind: 'laugh', start: 0.8 } }, particles: glut(8) },
  ],
};
