// neben-jorin-hof.js — Glimmertal: Linden am Hof (S55), Schluss von Jorins Nebengeschichte, wenn ihr den Hofweg gewählt habt (G22).
// Format: technik.md 17.2. Bei der Wahl „Dorf“ spielt stattdessen neben-jorin.js.
//
// Dieselben zwei jungen Linden, hier links und rechts vom Hofweg. Jorin denkt wieder in Jahrzehnten, aber an diesem Weg geht man nach Hause:
// Die Jahre fliegen vorbei, das Dach wächst zu, und beide kommen abends darunter heim. Die Bäume stehen, wo Jorin sie am nächsten Morgen
// pflanzt (content/people/builds.js, linden.hof). Beide bleiben im Spiel, wo sie sind (cast ohne at).

const at = (x, y, z) => ['path.end', [x, y, z]];
const baeume = [[0, -2], [0, 2]];                                            // der Weg läuft bei z 0 nach Westen zum Haus
const zaun = baeume.flatMap(([x, z]) => [[x - 1, 0, z], [x + 1, 0, z]]);
const fuss = baeume.map(([x, z]) => [x, 0, z]), blatt = baeume.map(([x, z]) => [x, 1, z]);
const stamm = baeume.flatMap(([x, z]) => [2, 3, 4].map((y) => [x, y, z]));
const krone = baeume.flatMap(([x, z]) => {
  const out = [];
  for (let y = 4; y <= 7; y += 1) { const r = y === 7 ? 1 : y === 4 ? 2 : 3; for (let dx = -r; dx <= r; dx += 1) for (let dz = -r; dz <= r; dz += 1) if ((dx || dz || y > 4) && !(Math.abs(dx) === r && Math.abs(dz) === r)) out.push([x + dx, y, z + dz]); }
  return out;
}).filter(([x, y, z], i, all) => all.findIndex((c) => c[0] === x && c[1] === y && c[2] === z) === i);   // über dem Weg greifen die Kronen ineinander
const an = 'path.end', zugleich = (to) => ({ to, order: 'zugleich' });

export default {
  id: 'neben.jorin.hof', name: 'Linden am Hofweg', place: 'weidenhang', after: { side: 'jorin' }, when: { chosen: 'jorin/hof' }, start: 'blende', end: 'blende', season: 'summer', alone: true,
  cast: { ich: {}, du: {}, jorin: { at: at(-1.5, 0, -0.9) } },
  sky: { hour: 16.5 }, weather: 'sun', music: 'hof',
  blocks: { zaun: { at: an, cells: zaun, show: 'block.fence' }, fuss: { at: an, cells: fuss, show: 'block.log' }, blatt: { at: an, cells: blatt, show: 'block.leaves' }, stamm: { at: an, cells: stamm, show: 'block.air' }, krone: { at: an, cells: krone, show: 'block.air' } },
  beats: [
    { say: 'jorin', text: 'Eine links, eine rechts. In zwanzig Jahren kommt ihr hier im Schatten nach Hause.',
      show: { jorin: { at: at(-1.5, 0, -0.9), face: at(-4, 0, 1) }, ich: { at: at(-0.2, 0, -0.1), face: 'jorin' }, du: { at: at(-0.7, 0, 0.9), face: 'jorin' } },
      camera: { shot: 'fahrt', from: at(-6.4, 1.9, 0.9), to: at(-5.8, 1.8, 0.7), look: at(-0.4, 0.95, 0), time: 4 } },
    // Zwanzig Jahre in sechs Sekunden, vom Nachmittag bis zu einem Abend
    { camera: { shot: 'fahrt', from: at(-7.6, 1.7, 0.4), to: at(-7, 1.7, 0.3), look: at(0, 1.4, 0), lookTo: at(0, 2.9, 0), time: 6.5, ease: 'gleich' }, hide: ['jorin', 'ich', 'du'], sky: { hour: 42, time: 6 }, sound: [{ name: 'scene.birds', start: 3.8 }],
      build: { zaun: { to: 'block.air', time: 1.2, start: 2 }, blatt: { to: 'block.log', time: 0.6, start: 0.9 }, stamm: { to: 'block.log', time: 2, start: 1.2, order: 'unten' }, krone: { to: 'block.leaves', time: 3.4, start: 2, order: 'unten' } } },
    // Heimkommen
    { camera: { shot: 'fest', at: at(-7, 1.7, 0.3), look: at(0, 2.1, 0) }, show: { ich: { at: at(2.4, 0, -0.45), face: 90 }, du: { at: at(2.4, 0, 0.5), face: 90 } }, move: { ich: { to: at(-3.6, 0, -0.45), speed: 1.4 }, du: { to: at(-3.6, 0, 0.5), speed: 1.4 } }, face: { ich: { to: 'du', start: 2.6 }, du: { to: 'ich', start: 3 } },
      particles: { kind: 'blaetter', at: at(-0.5, 0, 0), radius: 3.5, count: 26, color: [170, 200, 90] }, sound: { name: 'scene.birds', start: 2.4, gain: 0.7 }, time: 4.6 },
    // Heute
    { say: 'jorin', text: 'Gießen müsst ihr. Den Rest können sie allein.', fade: 'weiss', sky: { hour: 16.5 }, build: { zaun: zugleich('block.fence'), blatt: zugleich('block.leaves'), stamm: zugleich('block.air'), krone: zugleich('block.air') }, hold: { jorin: 'item.tool.can.glimmer' },
      show: { jorin: { at: at(-1.5, 0, -0.9), face: at(-4, 0, 1) }, ich: { at: at(-0.2, 0, -0.1), face: 'jorin' }, du: { at: at(-0.7, 0, 0.9), face: 'jorin' } }, camera: { shot: 'fest', at: at(-5, 1.6, 0.6), look: at(-0.8, 1.05, -0.1) }, gesture: { ich: { kind: 'nod', start: 0.8 }, du: { kind: 'nod', start: 1.1 } } },
  ],
};
