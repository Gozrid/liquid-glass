// altwald-erwachen.js — Glimmertal: Der Wurzelwächter erwacht (S10), nach altwald/schrein. Format: technik.md 17.2.
//
// Abend am Schrein. Das Licht der beiden läuft vom Tor durch die Wurzeln, bis es den Schlafenden erreicht. Er richtet sich auf, da reißt das
// Licht an einer Stelle ab, rechts zwischen Wurzelstumpf und Balken. Dort ist im Bauplan wirklich ein Block frei. Die Szene endet vor der
// Begegnung: Friedlich folgt die Frage im Tagebuch, sonst der Kampf. S11 (altwald-vogelrufe.js) schließt denselben Riss.

const w = (x, y, z) => ['waechter', [x, y, z]];
const TOR = w(2.9, 0.06, 0);                                               // hier liegt der Faden am Tor auf dem Boden
const RISS = w(-1.35, 1.5, 1);
const GRUEN = [150, 226, 96], ADER = 0.42;                                  // schmal: eine Ader im Holz, kein Scheinwerfer

export default {
  id: 'altwald.erwachen', name: 'Der Wurzelwächter erwacht', place: 'altwald', after: { chapter: 'altwald', step: 'schrein' }, start: 'blende', end: 'blende', alone: true,
  cast: { ich: { at: w(4.5, 0, 0.7), face: 90 }, du: { at: w(4.5, 0, -0.7), face: 90 }, wurzelwaechter: { at: 'waechter', face: -90, gesture: 'schlafen' } },
  sky: { hour: 20.1 }, weather: 'sun', music: 'still',
  beats: [
    // Beide halten den Faden ans Tor, dahinter schläft etwas
    { camera: { shot: 'fahrt', from: w(10.5, 4, 2.6), to: w(7.6, 2.7, 1.2), look: w(1.5, 1.2, 0), time: 4.5 }, thread: { ich: TOR, du: TOR }, light: { at: TOR, radius: 5, strength: 0.8, time: 2 }, particles: { kind: 'funken', at: TOR, radius: 0.5, count: 18, color: GRUEN } },
    // Das Licht läuft los
    { camera: { shot: 'fahrt', from: w(2.1, 0.9, 3), to: w(2.1, 1.4, 2.5), look: w(1.8, 0.2, 0), lookTo: w(-1, 1.3, 0), time: 4.6 },
      props: {
        links: { kind: 'lichtstrom', at: TOR, via: [w(1.8, 0.06, -0.7), w(0.2, 0.06, -1.3), w(-0.42, 0.1, -1), w(-0.44, 1, -1), w(-1.4, 1.2, -1), w(-1.42, 2.4, -1)], to: w(-1.42, 3.9, -0.2), start: 0.3, time: 4, ease: 'gleich', color: GRUEN, size: ADER },
        rechts: { kind: 'lichtstrom', at: TOR, via: [w(1.8, 0.06, 0.7), w(0.2, 0.06, 1.3), w(-0.42, 0.1, 1), w(-0.44, 0.95, 1)], to: w(-1.35, 1.1, 1), start: 0.5, time: 3.6, ease: 'gleich', color: GRUEN, size: ADER },
      },
      light: [{ at: TOR, radius: 5, strength: 0.8 }, { at: w(0.8, 0.4, 0), radius: 5, strength: 0.7, start: 1.2, time: 1 }, { at: w(-0.8, 2, 0), radius: 6, strength: 0.9, start: 2.8, time: 1.2 }], sound: [{ name: 'gift.light', start: 0.3 }, { name: 'gift.light', start: 2.6, gain: 0.6 }] },
    // Es erreicht ihn: Erde rieselt, die Augen gehen auf. Schnitt auf die beiden
    { camera: [{ shot: 'fahrt', from: w(3.1, 1, -0.9), to: w(3.4, 1.3, -0.8), look: w(0, 1.3, 0), lookTo: w(0, 1.8, 0), time: 3.2, shake: { strength: 0.5, start: 0.5, time: 2.4 } }, { shot: 'fest', at: w(1.8, 2, 0.1), look: [['ich', 'du'], [0, 1.15, 0]], time: 1.7 }],
      gesture: { wurzelwaechter: { kind: 'erwachen', start: 0.4 }, ich: { kind: 'startle', start: 3.3 }, du: { kind: 'startle', start: 3.45 } }, thread: { ich: null, du: null },
      sound: [{ name: 'scene.rock', start: 0.4, at: 'wurzelwaechter' }], particles: [{ kind: 'staub', at: 'wurzelwaechter', radius: 1.3, start: 0.4, time: 2.6, count: 34 }, { kind: 'blaetter', at: w(0, 0, 0), radius: 2, start: 0.6, time: 4, count: 18, color: [96, 158, 78] }] },
    // Er richtet sich auf
    { camera: [{ shot: 'fest', at: w(7.4, 1.3, 0), look: w(0, 1.7, 0), time: 2, shake: { strength: 0.35, start: 0.2, time: 1.6 } }, { shot: 'fahrt', from: w(3.3, 0.5, 0.9), to: w(3.7, 0.5, 0.7), look: w(0, 1.9, 0), time: 3.8 }], gesture: { wurzelwaechter: { kind: 'aufrichten', start: 0.3 } }, music: 'altwald',
      title: { text: 'Der Wurzelwächter', sub: 'Er hütet den Altwald', low: true, start: 2.1, time: 3.7 }, sound: { name: 'scene.rock', start: 0.2, gain: 0.5, at: 'wurzelwaechter' }, particles: { kind: 'funken', at: w(-0.6, 1.4, 0), radius: 1.8, count: 34, color: GRUEN } },
    // Rechts reißt das Licht ab
    { text: 'Doch an einem Riss kommt das Licht nicht weiter.', camera: { shot: 'fahrt', from: w(1.5, 1.7, 3.8), to: w(0.9, 1.6, 3.3), look: w(-1.2, 1.45, 1), time: 4 }, gesture: { wurzelwaechter: 'erwachen' }, music: 'still',
      particles: { kind: 'funken', at: w(-1.3, 1, 1), radius: 0.35, count: 26, color: GRUEN }, light: { at: RISS, radius: 4, strength: 0.7 } },
    { camera: [{ shot: 'fest', at: w(0.9, 1.6, 3.3), look: w(-1.2, 1.45, 1), time: 1.1 }, { shot: 'fest', at: w(3.6, 1.8, 0.2), look: w(0, 1.7, 0), time: 1.6 }], props: { links: null, rechts: null }, light: [],
      particles: { kind: 'splitter', at: w(-1.3, 1, 1), time: 1, count: 26, size: 0.45, color: GRUEN }, sound: { name: 'scene.shatter', gain: 0.35, at: RISS } },
    { say: 'wurzelwaechter', text: 'Kein Licht. Kein Weg. Wer seid ihr?', camera: { shot: 'nah', on: 'wurzelwaechter' }, light: { at: w(1.6, 2.4, 0), radius: 4, strength: 0.45, time: 0.5 } },
    { when: { peaceful: true }, say: 'wurzelwaechter', text: 'Etwas in mir ist gerissen. Ich weiß nicht mehr, was da hilft.', camera: { shot: 'schulter', from: 'ich', on: 'wurzelwaechter' } },
    { when: { peaceful: false }, say: 'wurzelwaechter', text: 'Zurück! An diese Wurzeln kommt niemand mehr heran.', camera: { shot: 'schulter', from: 'ich', on: 'wurzelwaechter', shake: { strength: 0.4, time: 0.9 } }, gesture: { wurzelwaechter: 'aufrichten', ich: { kind: 'startle', start: 0.3 }, du: { kind: 'startle', start: 0.45 } }, sound: { name: 'scene.rock', gain: 0.4, at: 'wurzelwaechter' } },
    // Die beiden sind sich einig
    { camera: { shot: 'fahrt', from: w(2.4, 1.7, -0.5), to: w(2.1, 1.65, -0.3), look: [['ich', 'du'], [0, 1.3, 0]], time: 3 }, face: { ich: { to: 'du', start: 0.2 }, du: { to: 'ich', start: 0.5 } }, gesture: { ich: { kind: 'nod', start: 0.9 }, du: { kind: 'nod', start: 1.3 } } },
  ],
};
