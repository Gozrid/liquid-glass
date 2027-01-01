// spiegelsee-glocke.js — Glimmertal: Die Glocke unter dem See (S46), nach spiegelsee/waechter. Format: technik.md 17.2.
//
// Der Schleusenwächter lässt das Wasser los. Es findet seinen Weg, und tief unten im versunkenen Dorf schlägt die Glocke. Passt zu beiden Spielweisen,
// nur sein erster Satz ist verschieden. Die Szene endet beim Wächter, die Wasserform folgt in gabe.js (spiegelsee.gabe).

const am = (x, y, z) => ['waechter', [x, y, z]];                           // Steg über dem Dorf, Wasserspiegel bei −2,1
const LINKS = am(-0.95, 0, -1.5), RECHTS = am(0.95, 0, -1.5), GRUND = am(0, -3, 1), BLAU = [150, 220, 255];
const RUHE = { camera: { shot: 'schulter', from: 'ich', on: 'schleusenwaechter', zoom: 0.8 }, gesture: { schleusenwaechter: 'sprechen' } };

export default {
  id: 'spiegelsee.glocke', name: 'Die Glocke unter dem See', place: 'spiegelsee', after: { chapter: 'spiegelsee', step: 'waechter' }, start: 'blende', end: 'blende', alone: true,
  cast: { ich: { at: LINKS, face: 'schleusenwaechter' }, du: { at: RECHTS, face: 'schleusenwaechter' }, schleusenwaechter: { at: 'waechter', face: 0, gesture: 'aufrichten' } },
  sky: { hour: 19.8 }, weather: 'sun', music: 'still',
  beats: [
    // Er senkt die Arme, das Wasser läuft ab
    { camera: { shot: 'fahrt', from: am(0, 1.6, -6.4), to: am(0, 1.5, -5.4), look: am(0, 1.3, -0.4), time: 4.4 }, gesture: { schleusenwaechter: { kind: 'beruhigen', start: 0.8 } }, light: { at: am(0, 1.6, -0.8), radius: 7, strength: 0.7, start: 1, time: 1.5 },
      sound: { name: 'gift.water', start: 1.2 }, particles: [{ kind: 'blasen', at: am(-3, -2, -1), radius: 1.4, start: 1, count: 34 }, { kind: 'blasen', at: am(3, -2, -1), radius: 1.4, start: 1.2, count: 34 }] },
    { when: { peaceful: true }, say: 'schleusenwaechter', text: 'Links und rechts. Seht ihr? Es wollte nie durch das Dorf hindurch.', ...RUHE },
    { when: { peaceful: false }, say: 'schleusenwaechter', text: 'Genug. Ihr seid nicht die Flut. Ihr seid zwei.', ...RUHE },
    // Unten im Dorf geht ein Licht an, die Glocke schlägt
    { text: 'Unten läutet wieder die Glocke. Diesmal hört sie nicht auf.', camera: { shot: 'fahrt', from: am(3.8, 2.4, -6), to: am(4.6, 3.4, -7), look: am(0, 0.4, -0.5), time: 6 }, sky: { hour: 20.6, time: 5 }, light: [{ at: am(0, 1.6, -0.8), radius: 6, strength: 0.5 }, { at: am(0, -2.4, 1), radius: 12, strength: 1, start: 0.4, time: 2.4 }],
      face: { ich: { to: GRUND, start: 0.8 }, du: { to: GRUND, start: 1 } }, sound: [{ name: 'scene.deepbell', start: 0.6, at: GRUND }, { name: 'scene.deepbell', start: 3.6, gain: 0.6, at: GRUND }], particles: { kind: 'funken', at: am(0, -1.6, 0), radius: 5, start: 0.8, count: 60, color: BLAU } },
    { say: 'schleusenwaechter', text: 'Hört ihr? Sie kennt die Lieder noch.', camera: { shot: 'nah', on: 'schleusenwaechter' }, music: 'spiegelsee', face: { ich: 'schleusenwaechter', du: 'schleusenwaechter' } },
    // Ausklang bei den beiden
    { camera: { shot: 'fahrt', from: am(0, 1.5, -4.9), to: am(0, 2.1, -6.6), look: am(0, 1.2, -1), time: 4.6 }, face: { ich: { to: 'du', start: 0.4 }, du: { to: 'ich', start: 0.7 } }, gesture: { ich: { kind: 'nod', start: 1.4 }, du: { kind: 'nod', start: 1.7 } },
      particles: { kind: 'funken', at: am(0, -1.4, -2), radius: 4, count: 40, color: BLAU } },
  ],
};
