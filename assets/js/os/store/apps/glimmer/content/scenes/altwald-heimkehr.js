// altwald-heimkehr.js — Glimmertal: Eine Amsel für Jorin (S42), nach altwald/heimkehr. Format: technik.md 17.2.
//
// Früher Morgen an Jorins Werkbank. Eine Amsel setzt sich neben sein Werkzeug, er pfeift ihr etwas vor. Falsch, aber sie antwortet.

const at = (x, y, z) => ['work.jorin', [x, y, z]];
const BANK = at(0.1, 1, -0.85), AMSEL = [52, 48, 56];

export default {
  id: 'altwald.heimkehr', name: 'Eine Amsel für Jorin', place: 'lindhain', after: { chapter: 'altwald', step: 'heimkehr' }, start: 'blende', end: 'blende',
  cast: { eins: { at: at(-1.55, 0, 1.1), face: 'jorin' }, zwei: { at: at(1.3, 0, -0.15), face: 'jorin' }, jorin: { at: at(-0.65, 0, 0.1), face: 180 } },
  sky: { hour: 6.7 }, weather: 'sun', music: 'still',
  beats: [
    // Noch ist es still
    { camera: { shot: 'fahrt', from: at(0.5, 2, 5.4), to: at(0.35, 1.8, 4.5), look: at(0, 1.2, 0), time: 4 }, gesture: { jorin: { kind: 'nod', start: 1.2 } }, sound: { name: 'scene.birds', start: 1.6, gain: 0.4 } },
    // Eine kommt herunter
    { camera: { shot: 'fahrt', from: at(0.95, 1.75, 2.5), to: at(0.85, 1.7, 2.2), look: at(-0.05, 1.3, -0.4), time: 3.6 }, face: { jorin: { to: BANK, start: 1.9 }, eins: { to: BANK, start: 1.7 }, zwei: { to: BANK, start: 1.8 } },
      props: { amsel: { kind: 'vogel', at: at(4.5, 5.5, -1.5), via: [at(1.6, 2.8, -0.4)], to: BANK, time: 2.2, ease: 'aus', size: 1.2, color: AMSEL } }, sound: { name: 'scene.birds', start: 2.3, gain: 0.7 } },
    { say: 'jorin', text: 'Die kenne ich. Ihre Großmutter hat schon meinen Großvater geweckt.', camera: { shot: 'fest', at: at(0.85, 1.7, 2.2), look: at(-0.05, 1.3, -0.4) }, props: { amsel: { at: BANK, mode: 'sitzen', yaw: 160 } }, face: { jorin: 'zwei' } },
    // Er pfeift, sie antwortet
    { text: 'Jorin pfeift ihr etwas vor. Es ist falsch. Sie antwortet trotzdem.', camera: { shot: 'fahrt', from: at(0.3, 1.8, 4.2), to: at(0.45, 2.1, 5.2), look: at(0, 1.2, 0), time: 5 }, face: { jorin: BANK },
      gesture: { jorin: { kind: 'talk', time: 1.6 }, eins: { kind: 'laugh', start: 1.9 }, zwei: { kind: 'laugh', start: 2.2 } }, music: 'lindhain', sound: [{ name: 'scene.birds', start: 1.8, gain: 0.9 }, { name: 'scene.birds', start: 3.4, gain: 0.5 }] },
  ],
};
