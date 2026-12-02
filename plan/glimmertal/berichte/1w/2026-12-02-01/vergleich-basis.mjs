// Messung 1W: alle 576 meshInput der Hofwelt (ohne Orte), dreimal je frische Welt, erster und zweiter Durchgang.
// Aufruf mit dem Ordner glimmer/ einer Fassung, z. B. aktueller Stand:
//   node plan/glimmertal/berichte/1w/2026-12-02-01/vergleich-basis.mjs "$PWD/assets/js/os/store/apps/glimmer"
// Basisstand 632239e: world/chunks.js, world/coords.js, world/terrain.js, content/blocks.js mit `git show 632239e:…`
// in einen leeren Ordner <basis>/world/… bzw. <basis>/content/… legen und `node vergleich-basis.mjs <basis>` aufrufen.
const root = process.argv[2];
const { createBlocks } = await import(root + '/content/blocks.js');
const { createWorld } = await import(root + '/world/chunks.js');
const { chunksIn } = await import(root + '/world/coords.js');
const blocks = createBlocks();
const meta = { seed: 20261202, generator: 1, bounds: { min: [-96, 0, -96], max: [96, 64, 96] } };
for (let r = 0; r < 3; r++) {
  const w = createWorld({ meta, blocks });
  const list = chunksIn(meta.bounds);
  const t0 = performance.now(); for (const p of list) w.meshInput(p, 0); const t1 = performance.now();
  for (const p of list) w.meshInput(p, 0); const t2 = performance.now();
  console.log(root.split('/').slice(-2).join('/'), 'fresh', (t1 - t0).toFixed(1), 'ms, warm', (t2 - t1).toFixed(1), 'ms');
}
