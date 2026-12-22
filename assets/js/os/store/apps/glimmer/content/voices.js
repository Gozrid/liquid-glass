// voices.js — Glimmertal: Stimmen der zwölf Bewohner und der fünf Wächter. Rein, in Node ladbar. Vertrag: technik.md 17.7.
//
// VOICES = { [id]: Stimme }     Kennungen aus content/people und content/creatures.js · GUARDIAN_VOICES = Kennungen der Wächter
//   pitch   Grundton in Hz · rate  Laute je Sekunde · swing  Melodie in Halbtönen · tract  Klangfarbe (über 1 heller, kleiner Mund)
//   hiss    Rauschen, 0 bis 1 (15 % nach der Hörprobe) · breath  Hauch in dB bei hiss 1 · tilt  Dämpfung der Höhen in dB
// voiceOf(id) → Stimme          Unbekannte Kennungen erhalten eine ruhige mittlere Stimme
// Hedda, Brannik und Pim tragen genau die Werte der Hörprobe (plan/glimmertal/hoerprobe-stimmen).

const voice = (pitch, rate, swing, tract, breath = -26, tilt = 5, hiss = 0.15) => Object.freeze({ pitch, rate, swing, tract, hiss, breath, tilt });

export const VOICES = Object.freeze({
  hedda: voice(235, 15, 2.4, 1.04, -24, 4),
  brannik: voice(118, 12, 1.8, 0.86, -28, 7),
  pim: voice(345, 18, 3.8, 1.26, -24, 2),
  lotte: voice(262, 16.5, 3.1, 1.1, -25, 3),        // Bäckerin: flink und warm
  ole: voice(104, 10.5, 1.5, 0.9, -23, 8),          // Fischer: langsam, leise, etwas rau
  mira: voice(222, 17, 2.0, 1.12, -26, 3),          // Archivarin: rasch und hell, wenig Auf und Ab
  rosweth: voice(196, 13, 2.2, 1.0, -24, 6),        // Gärtnerin: ruhig und weich
  anselm: voice(138, 11.5, 2.6, 0.95, -25, 6),      // Imker: summt mehr, als er spricht
  gerda: voice(182, 14.5, 2.9, 0.96, -27, 4),       // Wirtin: kräftig und fröhlich
  jorin: voice(96, 11, 1.4, 0.84, -28, 8),          // Förster: tief und knapp
  selma: voice(248, 15.5, 1.8, 1.08, -25, 4),       // Kartenmacherin: genau und gleichmäßig
  fabius: voice(152, 16, 3.4, 1.02, -26, 3),        // fahrender Händler: redet viel, viel Melodie
  // Wächter: tiefer, langsamer und mit großem Mundraum
  wurzelwaechter: voice(62, 7, 1.2, 0.66, -20, 10, 0.12),
  schleusenwaechter: voice(74, 8, 2.8, 0.72, -16, 9, 0.2),
  steinwaechter: voice(52, 6, 0.7, 0.62, -24, 12, 0.1),
  moorwaechterin: voice(148, 7.5, 3.2, 0.82, -12, 9, 0.24),
  sturmwaechter: voice(82, 9, 3.6, 0.7, -10, 6, 0.3),
});
export const GUARDIAN_VOICES = Object.freeze(['wurzelwaechter', 'schleusenwaechter', 'steinwaechter', 'moorwaechterin', 'sturmwaechter']);
const PLAIN = voice(180, 14, 2, 1);
export const voiceOf = (id) => (Object.hasOwn(VOICES, id) ? VOICES[id] : PLAIN);
