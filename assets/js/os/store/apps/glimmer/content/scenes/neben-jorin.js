// neben-jorin.js — Glimmertal: Linden am Hofweg (S39), Schluss von Jorins Nebengeschichte. Format: technik.md 17.2.
//
// Zwei kniehohe Linden mit Zaun, wo der Hofweg Lindhain verlässt. Jorin sagt „in zwanzig Jahren“, und das Bild zeigt sie: Tage fliegen vorbei,
// die Bäume wachsen zum Dach über dem Weg. Dann ist alles wieder klein. Die Linden stehen, wo das Dorf sie am nächsten Morgen baut
// (content/people/builds.js, linden.dorf, G14). Habt ihr den Hofweg gewählt, spielt neben-jorin-hof.js. Beide bleiben im Spiel, wo sie sind (cast ohne at).

const at = (x, y, z) => ['spawn.1', [x, y, z]];
const baeume = [[-1, -1], [-1, -4]];                                         // der Weg liegt östlich davon, x 0 bis 2
const zaun = baeume.flatMap(([x, z]) => [[x - 1, 0, z], [x + 1, 0, z]]);
const fuss = baeume.map(([x, z]) => [x, 0, z]), blatt = baeume.map(([x, z]) => [x, 1, z]);
const stamm = baeume.flatMap(([x, z]) => [2, 3, 4].map((y) => [x, y, z]));
const krone = baeume.flatMap(([x, z]) => {
  const out = [];
  for (let y = 4; y <= 7; y += 1) { const r = y === 7 ? 1 : y === 4 ? 2 : 3; for (let dx = -r; dx <= r; dx += 1) for (let dz = -r; dz <= r; dz += 1) if ((dx || dz || y > 4) && !(Math.abs(dx) === r && Math.abs(dz) === r)) out.push([x + dx, y, z + dz]); }
  return out;
});
const an = 'spawn.1', zugleich = (to) => ({ to, order: 'zugleich' });

export default {
  id: 'neben.jorin', name: 'Linden am Hofweg', place: 'lindhain', after: { side: 'jorin' }, when: { unchosen: 'jorin/hof' }, start: 'blende', end: 'blende', season: 'summer', alone: true,
  cast: { ich: {}, du: {}, jorin: { at: at(1, 0, -2.6) } },
  sky: { hour: 9 }, weather: 'sun', music: 'hof',
  blocks: { zaun: { at: an, cells: zaun, show: 'block.fence' }, fuss: { at: an, cells: fuss, show: 'block.log' }, blatt: { at: an, cells: blatt, show: 'block.leaves' }, stamm: { at: an, cells: stamm, show: 'block.air' }, krone: { at: an, cells: krone, show: 'block.air' } },
  beats: [
    { say: 'jorin', text: 'So. In zwanzig Jahren geht ihr hier im Schatten.', show: { jorin: { at: at(0.4, 0, -2.5), face: 180 }, ich: { at: at(2.1, 0, -0.1), face: 'jorin' }, du: { at: at(2.3, 0, -1.4), face: 'jorin' } },
      camera: { shot: 'fahrt', from: at(0.9, 1.9, 3.2), to: at(0.7, 1.8, 2.6), look: at(0.5, 0.95, -2.4), time: 4 } },
    // Zwanzig Jahre in sechs Sekunden
    { camera: { shot: 'fahrt', from: at(1.2, 1.6, 4), to: at(1.2, 1.7, 3.5), look: at(0, 1.4, -3), lookTo: at(0, 2.9, -3), time: 6.5, ease: 'gleich' }, hide: ['jorin', 'ich', 'du'], sky: { hour: 34, time: 6 }, sound: [{ name: 'scene.birds', start: 3.8 }],
      build: { zaun: { to: 'block.air', time: 1.2, start: 2 }, blatt: { to: 'block.log', time: 0.6, start: 0.9 }, stamm: { to: 'block.log', time: 2, start: 1.2, order: 'unten' }, krone: { to: 'block.leaves', time: 3.4, start: 2, order: 'unten' } } },
    { camera: { shot: 'fest', at: at(1.2, 1.7, 3.5), look: at(0.3, 2.3, -3) }, show: { ich: { at: at(1, 0, 0.6), face: 0 }, du: { at: at(2, 0, 0.6), face: 0 } }, move: { ich: { to: at(1, 0, -7.4), speed: 1.4 }, du: { to: at(2, 0, -7.4), speed: 1.4 } }, particles: { kind: 'blaetter', at: at(0, 0, -3), radius: 4, count: 26, color: [170, 200, 90] }, sound: { name: 'scene.birds', start: 2.5, gain: 0.7 } },
    // Heute
    { say: 'jorin', text: 'Bis dahin müsst ihr gießen.', fade: 'weiss', sky: { hour: 9 }, build: { zaun: zugleich('block.fence'), blatt: zugleich('block.leaves'), stamm: zugleich('block.air'), krone: zugleich('block.air') }, hold: { jorin: 'item.tool.can.glimmer' },
      show: { jorin: { at: at(0.4, 0, -2.5), face: 180 }, ich: { at: at(2.1, 0, -0.5), face: 'jorin' }, du: { at: at(2.3, 0, -1.7), face: 'jorin' } }, camera: { shot: 'fest', at: at(0.7, 1.6, 1.3), look: at(0.6, 1.05, -2.6) } },
  ],
};
