// spiegelsee-waechter.js — Glimmertal: Der Schleusenwächter fragt (S14), gleich nach S13. Format: technik.md 17.2.
//
// Er steigt neben dem Steg aus dem Wasser und tritt vor die beiden. Friedlich stellt er seine Frage, beide antworten in der Szene und zeigen es ihm
// danach im Spiel (G10). Mit Gefahren fordert er sie heraus, danach beginnt der Kampf. Beide Wege führen zu S46 (spiegelsee-glocke.js).
import { GUARDIANS } from '../creatures.js';

const am = (x, y, z) => ['waechter', [x, y, z]];                           // Steg über dem Dorf, Wasserspiegel bei −2,1
const NASS = [176, 222, 255], TIEF = am(3.6, -4.95, -1.5), OBEN = am(3.6, -2.5, -1.5), SPIEGEL = am(3.6, -2, -1.5);
const { answers, wrong } = GUARDIANS.schleusenwaechter.riddle;            // dieselben Antworten wie im Tagebuch

export default {
  id: 'spiegelsee.waechter', name: 'Der Schleusenwächter fragt', place: 'spiegelsee', after: { scene: 'spiegelsee.schleuse' }, start: 'blende', alone: true,
  cast: {
    ich: { at: am(-0.65, 0, -1.95), face: SPIEGEL }, du: { at: am(0.65, 0, -1.95), face: SPIEGEL },
    schleusenwaechter: { at: TIEF, face: 50, gesture: 'schlafen', free: true },
  },
  sky: { hour: 19.4 }, weather: 'sun', music: 'still',
  beats: [
    // Er steigt aus dem Wasser
    { camera: { shot: 'fahrt', from: am(4.6, 0.5, -7.2), to: am(4.1, 1, -7), look: am(1.75, -0.2, -1.7), time: 4.6, shake: { strength: 0.4, start: 0.6, time: 2.4 } }, move: { schleusenwaechter: { to: OBEN, start: 0.6, time: 3, ease: 'aus', face: 50 } },
      gesture: { schleusenwaechter: { kind: 'erwachen', start: 1.4 }, ich: { kind: 'startle', start: 1 }, du: { kind: 'startle', start: 1.2 } }, light: { at: SPIEGEL, radius: 9, strength: 0.9, time: 1.5 },
      sound: [{ name: 'gift.water', start: 0.5, at: SPIEGEL }, { name: 'scene.rock', start: 0.9, gain: 0.6, at: SPIEGEL }, { name: 'gift.water', start: 2, gain: 0.8, at: SPIEGEL }],
      particles: [{ kind: 'blasen', at: SPIEGEL, radius: 1.5, count: 40, size: 1.3 }, { kind: 'splitter', at: am(3.6, -1.4, -1.5), start: 1.1, time: 2, radius: 0.8, count: 50, color: NASS }] },
    // Er tritt vor die beiden
    { camera: { shot: 'fahrt', from: am(0, 0.8, -6.4), to: am(0, 1.1, -5.4), look: am(0, 1.6, -0.4), time: 2.8, shake: { strength: 0.5, start: 0.2, time: 0.8 } }, show: { schleusenwaechter: { at: 'waechter', face: 0 } }, face: { ich: { to: 'waechter', time: 0.1 }, du: { to: 'waechter', time: 0.1 } },
      gesture: { schleusenwaechter: { kind: 'aufrichten', start: 0.5 } }, sound: { name: 'scene.rock', gain: 0.5, at: 'waechter' }, particles: { kind: 'splitter', at: am(0, 1, 0), time: 1.4, radius: 0.7, count: 30, color: NASS }, light: { at: am(0, 1.6, -0.6), radius: 7, strength: 0.7 } },
    { say: 'schleusenwaechter', text: 'Ohne Licht vergisst der See. Zuerst die Lieder, dann die Häuser.', camera: { shot: 'nah', on: 'schleusenwaechter' }, gesture: { schleusenwaechter: 'sprechen' }, music: 'spiegelsee' },
    // Friedlich: seine Frage
    { when: { peaceful: true }, say: 'schleusenwaechter', text: 'Bald steigt das Wasser wieder. Wie schützt ihr das Dorf?', camera: { shot: 'schulter', from: 'ich', on: 'schleusenwaechter', zoom: 0.8 },
      choice: { chapter: 'spiegelsee', step: 'waechter', options: answers, wrong } },
    // Richtig geantwortet: Er will es sehen. Die Handlung folgt im Spiel, die Glocke läutet in S46
    { when: { peaceful: true }, say: 'schleusenwaechter', text: 'So dachten auch die Former. Dann macht ihm Platz: eine links von mir, eine rechts.', camera: { shot: 'schulter', from: 'du', on: 'schleusenwaechter', side: 'links' }, gesture: { schleusenwaechter: 'sprechen', ich: { kind: 'nod', start: 1.6 }, du: { kind: 'nod', start: 1.9 } } },
    { when: { peaceful: true }, camera: { shot: 'fahrt', from: am(0, 1.5, -4.6), to: am(0, 1.5, -5.3), look: am(0, 1.4, -0.8), time: 3 }, gesture: { schleusenwaechter: 'beruhigen' }, face: { ich: { to: 'du', start: 0.3 }, du: { to: 'ich', start: 0.6 } },
      sound: { name: 'gift.water', start: 0.5, gain: 0.6, at: SPIEGEL }, particles: { kind: 'blasen', at: SPIEGEL, radius: 1.5, count: 30 } },
    // Mit Gefahren: Er will es sehen
    { when: { peaceful: false }, say: 'schleusenwaechter', text: 'Das Wasser gehorcht nur zweien. Weicht ihm aus, und dann zeigt mir, dass ihr zwei seid.', camera: { shot: 'schulter', from: 'ich', on: 'schleusenwaechter', zoom: 0.8 }, gesture: { schleusenwaechter: 'sprechen' } },
    { when: { peaceful: false }, camera: { shot: 'fahrt', from: am(0, 0.8, -4.7), to: am(0, 0.45, -5.6), look: am(0, 1.8, 0), time: 3, shake: { strength: 0.5, start: 0.6, time: 1.6 } }, gesture: { schleusenwaechter: { kind: 'aufrichten', start: 0.3 } }, weather: { kind: 'rain', strength: 0.6, time: 2 },
      sound: [{ name: 'scene.storm', start: 0.3, gain: 0.7 }, { name: 'scene.rock', start: 0.5, at: 'waechter' }], light: { at: am(0, 1.8, -0.6), radius: 10, strength: 1, time: 0.8 } },
  ],
};
