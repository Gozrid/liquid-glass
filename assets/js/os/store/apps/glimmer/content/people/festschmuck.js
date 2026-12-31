// festschmuck.js — Glimmertal: Schmuck des Marktplatzes an Festtagen (Korrektur G15). Rein, ohne Welt und Uhr, in Node ladbar.
//
// Der Schmuck steht nur im Bild: Kein Block ändert sich, niemand kann ihn abbauen, nichts davon steht im Spielstand. Die Partie zeigt ihn
// den ganzen Festtag (play.js · decorNow), in Szenen ruht er, sie bringen ihren eigenen mit.
//
// FEST_DECOR[jahreszeit] = { cells, props, light?, after? }   alles relativ zur Platzmitte (Anker lindhain/market)
//   cells   [x, y, z, blockId]            Zellen für stage.overlay
//   props   { kind, at: [x, y, z], needs: [[x, z]…], … }   Gegenstände für render/props. at y 0 ist der Boden, needs die Zellen, die frei sein müssen
//   light   { at, radius, strength }      ein Punktlicht
//   after   { props, light }              kommt nach dem Finale dazu
// festDecor({ season, after, market, getBlock, isSolid, ways }) → { cells: [[pos, blockId]…], props: […], lights: […] }
//   isSolid(blockId) → boolean · ways = Set 'x,z' der Wege und Plätze der Gäste (village.festivalWays())
//   Lässt weg, was nicht passt: Zellen, in denen schon etwas steht oder denen der Boden fehlt, und Sperriges auf den Wegen der Gäste.

/** Mitte des Brunnens von der Platzmitte aus, wie WELL_FROM_MARKET in content/places/lindhain.js. */
const WELL = 3;
const FLOWERS = ['block.wild_daisy', 'block.wild_bluebell', 'block.wild_poppy'];
const rim = [[-1, -1], [0, -1], [1, -1], [1, 1], [0, 1], [-1, 1]];
const ring = [-2, -1, 0, 1, 2].flatMap((z) => [-2, -1, 0, 1, 2].filter((x) => Math.max(Math.abs(x), Math.abs(z)) === 2).map((x) => [x, z]));
const blooms = [
  ...rim.map(([x, z], i) => [WELL + x, 1, z, FLOWERS[i % 3]]),
  ...ring.map(([x, z], i) => [WELL + x, 0, z, FLOWERS[(i + 1) % 3]]),
];
const span = (x0, x1, z0, z1) => { const out = []; for (let z = z0; z <= z1; z += 1) for (let x = x0; x <= x1; x += 1) out.push([x, z]); return out; };
const table = (x, z, half) => ({ kind: 'festtafel', at: [x, 0, z], radius: half + 0.4, needs: span(x - half, x + half, z - 1, z + 1) });
const basket = (x, z, mode, y = 0) => ({ kind: 'korb', mode, at: [x, y, z], needs: [[x, z]] });
const lamp = (x, z, y = 0, mode = 'stehend') => ({ kind: 'laterne', mode, at: [x, y, z], glow: 1.1, needs: [[x, z]] });

const freeze = (v) => { if (v && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
export const FEST_DECOR = freeze({
  spring: { cells: blooms, props: [],
    after: { props: [{ kind: 'blumen', mode: 'leuchten', at: [WELL, 0, 0], radius: 2.7, count: 44, glow: 1.3 }], light: { at: [WELL, 1.4, 0], radius: 8, strength: 0.8 } } },
  summer: { cells: [], props: [table(-7, -1, 2), table(10, -1, 2)] },
  autumn: { cells: [[-9, 0, -1, 'block.hay'], [-8, 0, -1, 'block.hay'], [-8, 1, -1, 'block.hay'], [-7, 0, -1, 'block.hay'], [9, 0, -1, 'block.hay'], [10, 0, -1, 'block.hay'], [10, 1, -1, 'block.hay'], [11, 0, -1, 'block.hay']],
    props: [basket(-6, -1, 'kuerbis'), basket(-9, 0, 'kuerbis'), basket(8, -1, 'kuerbis'), basket(12, -1, 'kuerbis'), basket(10, 0, 'kuerbis'),
      basket(WELL - 1, -1, 'kuerbis', 1), basket(WELL + 1, 1, 'kuerbis', 1)] },
  winter: { cells: [], light: { at: [WELL, 1.8, 0], radius: 8, strength: 0.8 },
    props: [lamp(WELL - 1, -1, 1), lamp(WELL + 1, -1, 1), lamp(WELL - 1, 1, 1), lamp(WELL + 1, 1, 1), lamp(-9, -1, 0, 'stange'), lamp(-6, -1, 0, 'stange'), lamp(8, -1, 0, 'stange'), lamp(12, -1, 0, 'stange')] },
});

export function festDecor({ season, after = false, market, getBlock, isSolid, ways = new Set() }) {
  const plan = FEST_DECOR[season], out = { cells: [], props: [], lights: [] };
  if (!plan || !market) return out;
  const [mx, my, mz] = market, taken = new Set();
  const stands = (x, y, z) => getBlock(mx + x, my + y, mz + z) === 'block.air' && (isSolid(getBlock(mx + x, my + y - 1, mz + z)) || taken.has(`${x},${y - 1},${z}`));
  const inWay = (x, y, z) => (y < 2 && ways.has(`${mx + x},${mz + z}`)) || (x === 0 && z === 0);
  for (const [x, y, z, id] of plan.cells) {
    if (!stands(x, y, z) || (isSolid(id) ? inWay(x, y, z) : x === 0 && z === 0)) continue;
    if (isSolid(id)) taken.add(`${x},${y},${z}`);
    out.cells.push([[mx + x, my + y, mz + z], id]);
  }
  const extra = after ? plan.after : null, wellThere = getBlock(mx + WELL, my, mz) === 'block.water';
  for (const { at: [x, y, z], needs = null, ...prop } of [...plan.props, ...(extra?.props ?? [])]) {
    if (needs ? !needs.every(([a, b]) => stands(a, y, b) && !inWay(a, y, b)) : !wellThere) continue;
    out.props.push({ ...prop, pos: [mx + x + 0.5, my + y, mz + z + 0.5], yaw: 0, age: 60, id: `fest.${out.props.length}` });
  }
  const lit = extra?.light ?? plan.light;
  if (lit && wellThere) out.lights.push({ pos: [mx + lit.at[0] + 0.5, my + lit.at[1], mz + lit.at[2] + 0.5], radius: lit.radius, strength: lit.strength });
  return out;
}
