// Messung 1W, Härtefall: Hofwelt mit Weidenhang, 576 Laternen auf dem Gelände (alle 8 Zellen) und ein Tunnelnetz
// unter dem Plateau (Gänge alle 6 Zellen in x und z, y = 10…11). Fast jedes Feld braucht hier die volle Ausbreitung.
//   node plan/glimmertal/berichte/1w/2026-12-02-01/haertefall.mjs "$PWD/assets/js/os/store/apps/glimmer"
const root = process.argv[2];
const { blockTable, worldPlaces } = await import(root + '/content/catalog.js');
const { createWorld } = await import(root + '/world/chunks.js');
const { chunksIn } = await import(root + '/world/coords.js');
const { terrainHeight } = await import(root + '/world/terrain.js');
const meta = { seed: 20261202, generator: 1, bounds: { min: [-96, 0, -96], max: [96, 64, 96] } };
const blocks = blockTable();
const edits = [];
for (let x = -92; x < 96; x += 8) for (let z = -92; z < 96; z += 8) edits.push({ pos: [x, terrainHeight(meta, x, z) + 1, z], blockId: 'block.lantern' });
for (let x = -60; x < 60; x++) for (let z = -60; z < 60; z += 6) for (const y of [10, 11]) edits.push({ pos: [x, y, z], blockId: 'block.air' });
for (let z = -60; z < 60; z++) for (let x = -60; x < 60; x += 6) for (const y of [10, 11]) edits.push({ pos: [x, y, z], blockId: 'block.air' });
const list = chunksIn(meta.bounds);
for (let r = 0; r < 3; r++) {
  const w = createWorld({ meta, blocks, places: worldPlaces(), edits });
  const t0 = performance.now(); for (const p of list) w.meshInput(p, 0); const t1 = performance.now();
  console.log(`Härtefall ${edits.length} Änderungen (576 Laternen, Tunnelnetz): alle 576 meshInput ${(t1 - t0).toFixed(1)} ms`);
  if (r === 2) {
    const times = [];
    for (const [pos, a, b] of [[[0, 10, 0], 'block.lantern', 'block.air'], [[-60, 20, -60], 'block.stone', 'block.air'], [[4, 18, 0], 'block.air', 'block.stone']]) {
      for (let k = 0; k < 5; k++) for (const id of [a, b]) {
        const s = performance.now(); const ch = w.applyChanges([{ pos, blockId: id }]); for (const c of ch) w.meshInput(c, 0); times.push([performance.now() - s, ch.length]);
      }
    }
    times.sort((p, q) => p[0] - q[0]);
    console.log('Blockänderung im Härtefall: Median', times[times.length >> 1][0].toFixed(2), 'ms, max', times.at(-1)[0].toFixed(2), 'ms, bis', Math.max(...times.map((t) => t[1])), 'Teilstücke');
  }
}
