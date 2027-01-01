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
//   Statt needs: hooks: [[x, y, z]…]      die Blöcke, an denen der Gegenstand hängt (Traufen), dazu wahlfrei light: { radius, strength }
//   FEST_DECOR.finale ist kein Fest: Lindhain feiert den Tag des Abspanns und zwei Tage danach (Korrektur G9, finale.js · feastDay)
// festDecor({ season, after, market, getBlock, isSolid, ways, name = 'fest' }) → { cells: [[pos, blockId]…], props: […], lights: […] }
//   lights mit of gehören zum Gegenstand props[of] und gehen mit ihm an (festbeitrag.js · festShow)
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

/** Zwischen zwei Dachtraufen gespannt. Von Westen nach Osten (z fest) oder von Norden nach Süden (x fest), an den Blöcken a und b. */
const line = (a, b, mode, count, light = null) => {
  const along = a[0] === b[0] ? 2 : 0, half = (b[along] - a[along] - 1) / 2;
  return { kind: 'girlande', mode, count, glow: 1.1, radius: half, yaw: along ? Math.PI / 2 : 0, at: [(a[0] + b[0]) / 2, 3.5, (a[2] + b[2]) / 2], hooks: [a, b], ...(light ? { light } : {}) };
};
const eaves = (x, z) => ({ kind: 'laterne', mode: 'haengend', at: [x, 3, z], glow: 1.1, hooks: [[x, 3, z]] });
const GLOW = { radius: 9, strength: 0.7 };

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
  // G9: nach dem Abspann. Alles hängt über den Köpfen zwischen den Dächern um den Platz und trifft auf keinen Festschmuck
  finale: { cells: [], props: [
    line([-2, 3, -3], [5, 3, -3], 'laternen', 8, GLOW), line([-3, 3, 4], [8, 3, 4], 'wimpel', 18),
    line([-6, 3, -3], [-6, 3, 4], 'wimpel', 11), line([9, 3, -3], [9, 3, 4], 'wimpel', 11),
    line([-15, 3, -3], [-15, 3, 4], 'laternen', 7, GLOW), line([17, 3, -3], [17, 3, 4], 'laternen', 7, GLOW),
    ...[[-8, -3], [-4, -3], [6, -3], [11, -3], [-8, 4], [-4, 4], [11, 4], [14, 4]].map(([x, z]) => eaves(x, z)),
  ] },
});

export function festDecor({ season, after = false, market, getBlock, isSolid, ways = new Set(), name = 'fest' }) {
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
  for (const { at: [x, y, z], needs = null, hooks = null, light = null, ...prop } of [...plan.props, ...(extra?.props ?? [])]) {
    if (hooks ? !hooks.every(([a, b, c]) => isSolid(getBlock(mx + a, my + b, mz + c))) : needs ? !needs.every(([a, b]) => stands(a, y, b) && !inWay(a, y, b)) : !wellThere) continue;
    const pos = [mx + x + 0.5, my + y, mz + z + 0.5];
    out.props.push({ yaw: 0, ...prop, pos, age: 60, id: `${name}.${out.props.length}` });
    if (light) out.lights.push({ pos: [pos[0], pos[1] - 1, pos[2]], of: out.props.length - 1, ...light });
  }
  const lit = extra?.light ?? plan.light;
  if (lit && wellThere) out.lights.push({ pos: [mx + lit.at[0] + 0.5, my + lit.at[1], mz + lit.at[2] + 0.5], radius: lit.radius, strength: lit.strength });
  return out;
}
