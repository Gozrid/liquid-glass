// altwald-vogelrufe.js — Glimmertal: Vogelrufe (S11), nach altwald/waechter. Format: technik.md 17.2.
//
// Beide schließen mit ihren Fäden den Riss aus S10. Das Licht läuft hinauf bis in die Krone, die Nacht wird Morgen, und die Vögel aus S08
// singen wieder. Nur der erste Satz des Wächters hängt vom Weg ab: nach der Antwort oder nach dem Kampf. Die Gabe zeigt danach S01.

const w = (x, y, z) => ['waechter', [x, y, z]];
const RISS = w(-1.4, 1.5, 1);
const SCHULTER = ['wurzelwaechter', [0, 1.69, 0.72]];
const GRUEN = [150, 226, 96], ADER = 0.42, BLAU = [128, 158, 196];

export default {
  id: 'altwald.vogelrufe', name: 'Vogelrufe', place: 'altwald', after: { chapter: 'altwald', step: 'waechter' }, start: 'blende', end: 'blende', alone: true,
  cast: { ich: { at: w(2.2, 0, 0.8), face: 90 }, du: { at: w(2.2, 0, -0.8), face: 90 }, wurzelwaechter: { at: 'waechter', face: -90, gesture: 'erwachen' } },
  sky: { hour: 20.6 }, weather: 'sun', music: 'still',
  beats: [
    { when: { peaceful: true }, say: 'wurzelwaechter', text: 'Verbinden. Ja. So hat es der Baum immer gemacht.', camera: { shot: 'fahrt', from: w(4.4, 2.1, 0), to: w(3.9, 2, 0), look: w(0, 1.4, 0), time: 4 }, light: { at: w(1.4, 2.4, 0), radius: 4, strength: 0.45 } },
    { when: { peaceful: false }, say: 'wurzelwaechter', text: 'Haltet ein. Das ist kein Feuer in euren Händen. Das ist Licht.', camera: { shot: 'fahrt', from: w(4.4, 2.1, 0), to: w(3.9, 2, 0), look: w(0, 1.4, 0), time: 4 }, light: { at: w(1.4, 2.4, 0), radius: 4, strength: 0.45 } },
    // Zwei Fäden über den Riss
    { camera: { shot: 'fahrt', from: w(1.5, 1.7, 3.8), to: w(0.9, 1.6, 3.3), look: w(-1.2, 1.45, 1), time: 4.4 }, face: { ich: RISS, du: RISS }, thread: { ich: RISS, du: RISS }, light: { at: RISS, radius: 6, strength: 0.9, time: 1.4 },
      props: { rechts: { kind: 'lichtstrom', at: w(0.4, 0.06, 1.3), via: [w(-0.42, 0.1, 1), w(-0.44, 0.95, 1), w(-1.35, 1.1, 1), w(-1.42, 1.6, 1), w(-1.42, 2.6, 1)], to: w(-1.42, 3.9, 0.2), start: 0.9, time: 3, ease: 'gleich', color: GRUEN, size: ADER } },
      sound: [{ name: 'gift.light', start: 0.7 }, { name: 'story.solve', start: 2.2, gain: 0.6 }], particles: { kind: 'funken', at: w(-1.3, 1, 1), radius: 0.6, count: 30, color: GRUEN, size: ADER } },
    // Es läuft überall hin, er wird ruhig, die Nacht geht
    { camera: { shot: 'fahrt', from: w(1.2, 1.7, 3.6), to: w(0.8, 2.8, 6.8), look: w(0.4, 1.5, 0), lookTo: w(0.3, 2.3, 0), time: 6.5 }, thread: { ich: null, du: null }, face: { ich: 90, du: 90 }, gesture: { wurzelwaechter: { kind: 'beruhigen', start: 0.8 } }, music: 'altwald',
      props: {
        links: { kind: 'lichtstrom', at: w(0.4, 0.06, -1.3), via: [w(-0.42, 0.1, -1), w(-0.44, 1, -1), w(-1.4, 1.2, -1), w(-1.42, 2.4, -1)], to: w(-1.42, 3.9, -0.2), time: 1.6, ease: 'gleich', color: GRUEN, size: ADER },
        krone: { kind: 'lichtstrom', at: w(-1.42, 3.9, 0), to: w(-1.42, 5.9, 0), start: 1.5, time: 1, color: GRUEN, size: ADER },
        sued: { kind: 'lichtstrom', at: w(0.4, 0.06, 1.3), via: [w(1.4, 0.06, 3), w(1.8, 0.06, 5)], to: w(2.4, 0.06, 6.4), start: 1.4, time: 2.4, color: GRUEN, size: ADER },
        nord: { kind: 'lichtstrom', at: w(0.4, 0.06, -1.3), via: [w(1, 0.06, -3), w(1.2, 0.06, -5)], to: w(1.6, 0.06, -7.4), start: 1.4, time: 2.4, color: GRUEN, size: ADER },
      },
      light: [{ at: w(-0.6, 2, 0), radius: 8, strength: 0.9, time: 0.8 }, { at: w(1, 5, 0), radius: 7, strength: 0.6, start: 2, time: 1 }], sky: { hour: 30.4, time: 6.4 }, sound: { name: 'story.gift', start: 0.6, gain: 0.7 }, particles: { kind: 'funken', at: w(-0.5, 1.5, 0), radius: 3, count: 60, color: GRUEN, size: ADER } },
    // Der erste Vogel setzt sich auf seine Schulter
    { camera: { shot: 'fahrt', from: w(2.1, 2, 2.7), to: w(1.9, 1.9, 2.4), look: w(0, 1.7, 0.2), time: 3.6 }, props: { erster: { kind: 'vogel', at: w(3, 6, -7), via: [w(1, 3.6, -1.6), w(0.5, 2.6, 0.4)], to: SCHULTER, time: 2.6, ease: 'aus', size: 1.1, color: BLAU } }, sound: { name: 'scene.birds', start: 2.4, gain: 0.7, at: 'wurzelwaechter' } },
    { say: 'wurzelwaechter', text: 'Hört ihr? Sie haben nur auf das Licht gewartet.', camera: { shot: 'fest', at: w(1.9, 1.9, 2.1), look: w(0, 1.25, 0.15) }, props: { erster: { at: SCHULTER, mode: 'sitzen' } } },
    // Dann alle
    { camera: { shot: 'fahrt', from: w(0.9, 1.1, 5.4), to: w(0.8, 1, 6), look: w(1, 1.8, 0), lookTo: w(0.9, 3.9, -1), time: 5 },
      props: { schwarm: { kind: 'vogel', at: w(8, 4.4, -3), via: [w(1.5, 5.4, -1.5)], to: w(-7, 9, -3), count: 14, radius: 2.2, size: 1.3, time: 4.4, start: 0.3, ease: 'gleich', color: BLAU }, paar: { kind: 'vogel', at: w(-5, 6.5, -4), via: [w(0, 6.6, -2)], to: w(7, 9, -3), count: 7, radius: 1.4, size: 1.3, time: 3.6, start: 1.4, ease: 'gleich', color: BLAU } },
      sound: [{ name: 'scene.birds', gain: 1 }, { name: 'scene.birds', start: 2, gain: 0.8 }], gesture: { ich: { kind: 'wave', start: 1.4 }, du: { kind: 'laugh', start: 1.1 } } },
    { say: 'wurzelwaechter', text: 'Folgt den Wurzeln. Sie führen zum Baum, und seine Krone steht über den Wolken.', camera: { shot: 'schulter', from: 'ich', on: 'wurzelwaechter' } },
    // Morgen über der Lichtung
    { camera: { shot: 'fahrt', from: w(-0.6, 2, -3.7), to: w(-1.1, 3.9, -5.6), look: w(1.3, 1.2, 0), lookTo: w(1.2, 1.7, 0), time: 5 }, face: { ich: { to: 'du', start: 0.3 }, du: { to: 'ich', start: 0.6 } }, gesture: { ich: { kind: 'nod', start: 1 }, du: { kind: 'nod', start: 1.3 } }, sound: { name: 'scene.birds', start: 1.2, gain: 0.7 },
      props: { schwarm: { kind: 'vogel', at: w(-1, 8, 0), count: 9, radius: 5, color: BLAU }, paar: null }, particles: { kind: 'blueten', at: w(0, 0, 0), radius: 5, count: 36 } },
  ],
};
