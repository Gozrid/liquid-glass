// neben-anselm.js — Glimmertal: Ein neuer Schwarm (S37), Schluss von Anselms Nebengeschichte. Format: technik.md 17.2.
//
// Alles ganz langsam. Eine Biene sieht nach, wer da steht: Jede sieht sie um den eigenen Kopf kreisen. Der Schwarm lebt nur im Bild, der Stock aus zwei Bündeln Stroh
// steht, wo das Dorf ihn am nächsten Morgen baut (content/people/builds.js, G14).

const at = (x, y, z) => ['work.anselm', [x, y, z]];
const AST = at(-1, 2.55, -0.9), STOCK = at(-1, 0.95, 0.4);

export default {
  id: 'neben.anselm', name: 'Ein neuer Schwarm', place: 'lindhain', after: { side: 'anselm' }, start: 'blende', end: 'blende', season: 'spring',
  cast: { ich: { at: at(1.4, 0, -3.6), face: AST }, du: { at: at(2.5, 0, -2.9), face: AST }, anselm: { at: at(-0.2, 0, -1.9), face: AST } },
  sky: { hour: 8 }, weather: 'sun', music: 'still',
  blocks: { stock: { at: 'work.anselm', cells: [0, 1].map((y) => [-1, y, 1, 'block.thatch']) } },
  props: { schwarm: { kind: 'biene', mode: 'traube', at: AST, count: 90, radius: 0.3 } },
  beats: [
    { say: 'anselm', text: 'Langsam. Noch langsamer. So, als hättet ihr heute gar nichts mehr vor.', camera: { shot: 'fahrt', from: at(1.3, 2.2, 2.3), to: at(1.1, 2.1, 1.8), look: at(-0.2, 1.42, -1.6), time: 6, ease: 'gleich' },
      move: { ich: { to: at(1.1, 0, -2.5), speed: 0.3 }, du: { to: at(2.1, 0, -1.9), speed: 0.3 } }, sound: { name: 'hive.collect', start: 0.6, gain: 0.5 } },
    // Eine Biene sieht nach
    { say: 'anselm', text: 'Stillhalten. Die schaut nur nach, ob ihr Blumen seid.', camera: { shot: 'nah', on: 'ich' }, face: { ich: at(1.8, 0, 1), du: 'ich' }, props: { eine: { kind: 'biene', count: 1, radius: 0.6, size: 1.9, at: ['ich', [0.25, 1.75, 0.35]] } }, sound: { name: 'hive.collect', start: 0.3, gain: 0.35 } },
    // Der Schwarm zieht ein
    { camera: { shot: 'fahrt', from: at(2.7, 1.6, -3.9), to: at(2.1, 1.5, -3.1), look: at(-0.6, 1.9, -0.6), lookTo: at(-0.7, 1.05, 0.7), time: 7 }, music: 'lindhain', face: { ich: { to: STOCK, start: 3 }, du: { to: STOCK, start: 3.4 }, anselm: { to: STOCK, start: 3 } }, show: { ich: { at: at(3, 0, -0.9), face: AST }, du: { at: at(2.8, 0, 0.3), face: AST }, anselm: { at: at(1.2, 0, 0.5), face: AST } },
      props: { eine: { at: at(1.6, 1.9, -1), to: at(-0.4, 1.8, -0.4), time: 2 }, schwarm: { mode: 'fliegen', to: STOCK, via: [at(-0.2, 2.2, -1.5), at(-0.1, 1.5, -1.1)], start: 0.4, time: 5.8, ease: 'sanft', radius: 0.6 } }, sound: [{ name: 'hive.collect', start: 0.5, gain: 0.8 }, { name: 'hive.collect', start: 3 }, { name: 'story.solve', start: 6, gain: 0.6 }] },
    { say: 'anselm', text: 'Eingezogen. Ihr dürft jetzt wieder atmen.', camera: { shot: 'fahrt', from: at(1.3, 1.65, -3.6), to: at(1.1, 1.65, -3.2), look: at(0.4, 1.25, 0.5), time: 3 }, face: { anselm: ['ich', 'du'], ich: 'anselm', du: 'anselm' }, props: { eine: null, schwarm: { radius: 0.4, count: 10 } }, gesture: { ich: { kind: 'laugh', start: 1.6 }, du: { kind: 'laugh', start: 1.9 } } },
  ],
};
