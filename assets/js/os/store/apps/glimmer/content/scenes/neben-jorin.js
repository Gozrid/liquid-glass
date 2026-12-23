// neben-jorin.js — Glimmertal: Linden am Hofweg (S39), Schluss von Jorins Nebengeschichte. Format: technik.md 17.2.
//
// Kniehohe Linden mit Zaun am Hofweg. Jorin sagt „in zwanzig Jahren“, und das Bild zeigt sie: Tage fliegen vorbei, die Bäume wachsen zum
// Dach über dem Weg. Dann ist alles wieder klein. Linden und Zäune gibt es nur im Bild. Beide bleiben im Spiel, wo sie sind (cast ohne at).

const at = (x, y, z) => ['weidenhang/path.end', [x, y, z]];
const REIHE = [-4, -8, -12], SEITEN = [-2, 2];
const baeume = REIHE.flatMap((x) => SEITEN.map((z) => [x, z]));
const zaun = baeume.flatMap(([x, z]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => [x + dx, 0, z + dz]));
const fuss = baeume.map(([x, z]) => [x, 0, z]), blatt = baeume.map(([x, z]) => [x, 1, z]);
const stamm = baeume.flatMap(([x, z]) => [2, 3, 4].map((y) => [x, y, z]));
const krone = baeume.flatMap(([x, z]) => {
  const out = [];
  for (let y = 4; y <= 7; y += 1) { const r = y === 7 ? 1 : 2; for (let dx = -r; dx <= r; dx += 1) for (let dz = -r; dz <= r; dz += 1) if ((dx || dz || y > 4) && !(Math.abs(dx) === 2 && Math.abs(dz) === 2 && y !== 5)) out.push([x + dx, y, z + dz]); }
  return out;
});
const an = 'weidenhang/path.end', zugleich = (to) => ({ to, order: 'zugleich' });

export default {
  id: 'neben.jorin', name: 'Linden am Hofweg', place: 'lindhain', after: { side: 'jorin' }, start: 'blende', end: 'blende', season: 'summer', alone: true,
  cast: { ich: {}, du: {}, jorin: { at: at(-2, 0, 0) } },
  sky: { hour: 9 }, weather: 'sun', music: 'hof',
  blocks: { zaun: { at: an, cells: zaun, show: 'block.fence' }, fuss: { at: an, cells: fuss, show: 'block.log' }, blatt: { at: an, cells: blatt, show: 'block.leaves' }, stamm: { at: an, cells: stamm, show: 'block.air' }, krone: { at: an, cells: krone, show: 'block.air' } },
  beats: [
    { say: 'jorin', text: 'So. In zwanzig Jahren geht ihr hier im Schatten.', show: { jorin: { at: at(-2, 0, 0), face: -90 }, ich: { at: at(-0.4, 0, 0.95), face: 'jorin' }, du: { at: at(-0.4, 0, -0.95), face: 'jorin' } },
      camera: { shot: 'fahrt', from: at(1.9, 1.75, 0.5), to: at(1.6, 1.7, 0.1), look: at(-2.4, 1.2, 0), time: 4 } },
    // Zwanzig Jahre in sechs Sekunden
    { camera: { shot: 'fahrt', from: at(1.6, 1.6, 0), to: at(1.2, 1.7, 0), look: at(-6, 1.4, 0), lookTo: at(-6, 2.7, 0), time: 6.5, ease: 'gleich' }, hide: ['jorin', 'ich', 'du'], sky: { hour: 34, time: 6 }, sound: [{ name: 'scene.birds', start: 3.8 }],
      build: { zaun: { to: 'block.air', time: 1.2, start: 2 }, blatt: { to: 'block.log', time: 0.6, start: 0.9 }, stamm: { to: 'block.log', time: 2, start: 1.2, order: 'unten' }, krone: { to: 'block.leaves', time: 3.4, start: 2, order: 'unten' } } },
    { camera: { shot: 'fest', at: at(1.2, 1.7, 0), look: at(-6, 2.2, 0) }, show: { ich: { at: at(-1.6, 0, -0.45), face: 90 }, du: { at: at(-1.6, 0, 0.45), face: 90 } }, move: { ich: { to: at(-10.4, 0, -0.45), speed: 1.5 }, du: { to: at(-10.4, 0, 0.45), speed: 1.5 } }, particles: { kind: 'blaetter', at: at(-6, 0, 0), radius: 5, count: 26, color: [170, 200, 90] }, sound: { name: 'scene.birds', start: 2.5, gain: 0.7 } },
    // Heute
    { say: 'jorin', text: 'Bis dahin müsst ihr gießen.', fade: 'weiss', sky: { hour: 9 }, build: { zaun: zugleich('block.fence'), blatt: zugleich('block.leaves'), stamm: zugleich('block.air'), krone: zugleich('block.air') }, hold: { jorin: 'item.tool.can.glimmer' },
      show: { jorin: { at: at(-2.1, 0, 0.6), face: -90 }, ich: { at: at(-0.2, 0, 1.3), face: 'jorin' }, du: { at: at(-0.6, 0, -0.7), face: 'jorin' } }, camera: { shot: 'fest', at: at(0.9, 1.5, 0.4), look: at(-2.6, 1.2, 0.9) } },
  ],
};
