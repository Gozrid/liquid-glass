// altwald-stille.js — Glimmertal: Stille am Waldrand (S08), nach altwald/start. Format: technik.md 17.2.
//
// Beide gehen im ersten Morgengrauen in den Wald. Keine Musik, nur ihre Schritte. Die Vögel sitzen noch da, aber keiner singt: S11
// (altwald-vogelrufe.js) löst das auf. Der Schwenk mit Ortsnamen lief schon (altwald.ankunft), hier geht es dicht am Boden weiter.

const vorn = (x, y, z) => ['bruecke', [x, y, z]];                          // östlicher Brückenkopf
const AST = [1, 7, 6];                                                     // oben auf der Krone am Weg
// Die Krone im Bild steht auch dann, wenn der Baum gefällt ist: Sonst säßen die Vögel in der Luft
const KRONE = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]].map(([x, z]) => [AST[0] + x, AST[1] - 1, AST[2] + z]);
const vogel = (x, z, yaw) => ({ kind: 'vogel', mode: 'sitzen', at: vorn(AST[0] + x, AST[1], AST[2] + z), yaw, size: 1.4, color: [128, 158, 196] });

export default {
  id: 'altwald.stille', name: 'Stille am Waldrand', place: 'altwald', after: { chapter: 'altwald', step: 'start' }, start: 'blende', end: 'blende', alone: true,
  cast: { ich: { at: ['eingang', [0, 0, -0.7]], face: 90 }, du: { at: ['eingang', [0, 0, 0.7]], face: 90 } },
  sky: { hour: 5.9 }, weather: { kind: 'fog', strength: 0.85 }, music: 'still',
  blocks: { krone: { at: 'bruecke', cells: KRONE, show: 'block.leaves' } },
  props: { eins: vogel(0.2, -1, -35), zwei: vogel(-0.2, -0.2, -80), drei: vogel(0.85, 0.05, 5) },
  beats: [
    // Nur ihre Schritte
    { camera: { shot: 'fahrt', from: ['eingang', [3.8, 2.6, -0.3]], to: ['eingang', [-2.6, 1.9, 0]], look: ['schrein', [0, 1.6, 0]], time: 6, ease: 'aus' },
      move: { ich: { to: vorn(-0.7, 0, -0.7), speed: 1.35, start: 0.4 }, du: { to: vorn(-0.7, 0, 0.7), speed: 1.3, start: 0.6 } }, particles: { kind: 'blaetter', at: vorn(-1, 0, 0), radius: 5, count: 16 } },
    // Oben in der Krone
    { text: 'Die Vögel sitzen noch in den Kronen. Aber keiner singt.', camera: { shot: 'fahrt', from: vorn(2.7, 7.85, 3.8), to: vorn(2.4, 7.7, 4.1), look: vorn(1.15, 7.18, 5.6), time: 4.5 },
      face: { ich: vorn(1, 0, 6), du: vorn(1, 0, 6) } },
    // Langsam über die Schlucht zum Tor
    { text: 'Nur hinter der Schlucht brennt noch Licht.', camera: { shot: 'fahrt', from: vorn(3.4, 2.7, 0), to: vorn(-4.6, 1.9, 0), look: ['schrein', [0, 1.2, 0]], time: 7 }, face: { ich: 90, du: 90 },
      sound: { name: 'story.step', start: 4.6, gain: 0.3 }, light: { at: ['schrein', [0, 1.4, 0]], radius: 7, strength: 0.7, start: 2.5, time: 2.5 }, particles: { kind: 'blaetter', at: vorn(-7, 0, 0), radius: 5, count: 14 } },
    // Gemeinsam weiter
    { camera: { shot: 'fest', at: vorn(-5.4, 1.7, 0.4), look: [['ich', 'du'], [0, 1.15, 0]] }, gesture: { ich: { kind: 'nod', start: 1.1 }, du: { kind: 'nod', start: 1.5 } }, face: { ich: { to: 'du', start: 0.4 }, du: { to: 'ich', start: 0.7 } }, time: 3.2 },
  ],
};
