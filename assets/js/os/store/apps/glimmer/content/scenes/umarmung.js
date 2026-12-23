// umarmung.js — Glimmertal: Umarmung (S03). Die Kamera umkreist beide einmal, höchstens einmal am Tag. Format: technik.md 17.2.
//
// Beide bleiben, wo sie stehen. Der Kreis beginnt und endet hinter der eigenen Figur, dort, wo auch die Spielkamera steht. Kein Text, keine
// Balken, keine Zustimmung: Ein Tippen beendet ihn sofort.

export default {
  id: 'umarmung', name: 'Umarmung', place: 'weidenhang', after: { hug: true }, repeat: 'tag', agree: false, bars: false, start: 'weich', end: 'weich',
  cast: { ich: { face: 'du' }, du: { face: 'ich' } },
  beats: [
    { camera: { shot: 'umkreisen', around: ['ich', 'du'], von: 180, angle: 360, distance: 3.4, height: 2, look: [['ich', 'du'], [0, 1.2, 0]], time: 4.6 },
      move: { ich: { to: [['ich', 'du'], [0, 0, 0]], near: 0.4, time: 0.7 }, du: { to: [['ich', 'du'], [0, 0, 0]], near: 0.4, time: 0.7 } }, gesture: { ich: { kind: 'hug', time: 4.6 }, du: { kind: 'hug', time: 4.6 } },
      particles: { kind: 'funken', at: [['ich', 'du'], [0, 1.9, 0]], radius: 0.9, count: 16, color: [255, 190, 176], start: 0.5, time: 3.6 }, light: { at: [['ich', 'du'], [0, 1.4, 0]], radius: 5, strength: 0.45, time: 1 } },
  ],
};
