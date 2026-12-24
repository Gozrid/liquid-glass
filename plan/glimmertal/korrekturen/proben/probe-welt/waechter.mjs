// Entwurf Wächterkampf durchgerechnet: echte Orte, echte Bewegung (stepActor + moveBody), zwei Figuren als Automaten.
const R = new URL('../../../../../', import.meta.url).pathname, G = R + 'assets/js/os/store/apps/glimmer/';
const { build } = await import(R + 'plan/glimmertal/berichte/review/2026-12-22/welt/basis.mjs');
const { stepActor } = await import(G + 'sim/movement.js'); const physics = await import(G + 'world/collision.js');
const w = build(20261202), T = 0.05;
export const FIGHT = {   // warn, offen, kurz, ruhe in Ticks · runden · schale (Punkte je Runde) · zone
  altwald:       { a: ['altwald', 'waechter'], runden: 3, schale: 3, warn: 44, offen: 100, kurz: 60, zone: ['kreis', 2.2], kraft: 3 },
  spiegelsee:    { a: ['spiegelsee', 'waechter'], runden: 3, schale: 4, warn: 44, offen: 100, kurz: 60, zone: ['ring', 4], kraft: 3 },
  kammgebirge:   { a: ['kammgebirge', 'waechter'], runden: 3, schale: 4, warn: 40, offen: 90, kurz: 55, zone: ['bahn', 1.2, 9], kraft: 4 },
  daemmermoor:   { a: ['daemmermoor', 'waechterin'], runden: 4, schale: 4, warn: 40, offen: 90, kurz: 55, zone: ['kreise', 2], kraft: 3 },
  finale:        { a: ['himmelsinseln', 'waechter'], runden: 5, schale: 4, warn: 38, offen: 80, kurz: 50, zone: ['kreise', 1.8], kraft: 4, zusammen: true },
};
const WAFFE = { Hand: [1, 16, 2], Stab: [2, 14, 3.2], Schwert: [3, 8, 2.4], Schleuder: [2, 24, 14] };
const RUHE = 24, RAND = 0.15;
const walls = [];
let seed = 1; const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32, gauss = (m, s) => Math.max(0.25, m + s * (rnd() + rnd() + rnd() - 1.5) * 1.41);
export const inZone = (z, p) => z.some((q) => q.t === 'c' ? Math.hypot(p[0] - q.x, p[2] - q.z) < q.r - RAND : (() => { const dx = p[0] - q.x, dz = p[2] - q.z, l = dx * q.dx + dz * q.dz; return l > 0 && l < q.l && Math.abs(dx * q.dz - dz * q.dx) < q.b - RAND; })());
const zonesOf = (f, m, pos, ti) => f.zone[0] === 'kreis' ? [{ t: 'c', x: pos[ti][0], z: pos[ti][2], r: f.zone[1] }] : f.zone[0] === 'ring' ? [{ t: 'c', x: m[0], z: m[2], r: f.zone[1] }] : f.zone[0] === 'kreise' ? pos.map((p) => ({ t: 'c', x: p[0], z: p[2], r: f.zone[1] })) : (() => { const dx = pos[ti][0] - m[0], dz = pos[ti][2] - m[2], d = Math.hypot(dx, dz) || 1; return [{ t: 'l', x: m[0], z: m[2], dx: dx / d, dz: dz / d, b: f.zone[1], l: f.zone[2] }]; })();
const step = (b, input) => { const r = stepActor(w.world, physics, b.a, b.m, input, T); b.a = r.actor; b.m = r.motion; };
function escape(pos, z, max = 60) { let best = null; for (let k = 0; k < 16; k++) { const b = { a: { id: 'a', slot: 1, pos, yaw: 0, pitch: 0 }, m: { vel: [0, 0, 0], onGround: true } }, yaw = k * Math.PI / 8; for (let i = 1; i <= max; i++) { step(b, { forward: 1, jump: true, yaw }); if (b.a.pos[1] < pos[1] - 1.1) break; if (!inZone(z.map((q) => ({ ...q, r: q.r + .3, b: q.b + .3 })), b.a.pos)) { if (!best || i < best.n) best = { n: i, yaw }; break; } } } return best; }
export function setup(key) { const f = FIGHT[key], c = w.world.anchors().find((q) => q.placeId === f.a[0] && q.id === f.a[1]).pos, m = [c[0] + .5, c[1], c[2] + .5]; const cells = [], seen = new Set(), q = [[c[0], c[2] + (key === 'x' ? 0 : 0)]]; const free = (x, y, z) => !physics.solidAt(w.world, x, y, z);
  for (let i = 0; i < q.length; i++) { const [x, z] = q[i], k = x + ',' + z; if (seen.has(k) || Math.hypot(x - c[0], z - c[2]) > 7) continue; seen.add(k); if (!free(x, c[1], z) || !free(x, c[1] + 1, z) || free(x, c[1] - 1, z)) continue; if (Math.hypot(x - c[0], z - c[2]) >= 1.5) cells.push([x + .5, c[1], z + .5]); q.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]); } return { f, m, cells }; }
function fight(key, waffe, skill) { const { f, m, cells } = setup(key), [dmg, tempo, reach] = WAFFE[waffe], near = cells.filter((c) => Math.hypot(c[0] - m[0], c[2] - m[2]) < 5);
  const B = [0, 1].map(() => ({ a: { id: 'a', slot: 1, pos: [...near[Math.floor(rnd() * near.length)]], yaw: 0, pitch: 0 }, m: { vel: [0, 0, 0], onGround: true }, mut: 5, mutAt: 0, swing: -99, down: 0, hits: 0 }));
  let ph = 'ruhe', at = 0, ti = 0, runde = 0, schale = f.schale, z = [], t = 0, falls = 0, wurf = [], lang = f.offen, beide = [0, 0], kraft = 0, missed = 0, sturz = 0;
  for (; t < 20 * 300; t++) { const alive = B.filter((b) => !b.down).length;
    for (const b of B) if (b.down && t > b.down + 60) { b.down = 0; b.mut = 2; b.mutAt = t; } else if (!b.down && b.mut < 5 && t - b.mutAt >= 400) { b.mut++; b.mutAt = t; }
    if (!alive) return { sec: t * T, falls, verloren: 1, mut: 0, kraft, sturz };
    if (ph === 'ruhe' && t >= at + RUHE && alive === 2) { ph = 'warn'; at = t; z = zonesOf(f, m, B.map((b) => b.a.pos), ti); wurf = B.map((b) => rnd() < skill.sieht ? { ab: t + gauss(skill.react, skill.streu) / T, weg: inZone(z, b.a.pos) ? escape(b.a.pos, z) : null } : null); }
    else if (ph === 'warn' && t >= at + f.warn) { let hitT = false; B.forEach((b, i) => { if (!b.down && inZone(z, b.a.pos)) { b.mut--; b.mutAt = t; b.hits++; kraft += f.kraft; if (i === ti) hitT = true; if (b.mut <= 0) { b.down = t; falls++; } } }); ph = 'offen'; at = t; lang = hitT ? f.kurz : f.offen; beide = [0, 0]; B.forEach((b) => (b.ab = t + gauss(skill.react, skill.streu) / T)); }
    else if (ph === 'offen' && t >= at + lang) { ph = 'ruhe'; at = t; ti = 1 - ti; missed++; }
    B.forEach((b, i) => { let input = {}; if (b.down) return; const d = Math.hypot(b.a.pos[0] - m[0], b.a.pos[2] - m[2]), to = Math.atan2(-(m[0] - b.a.pos[0]), -(m[2] - b.a.pos[2])); const letzte = f.zusammen && runde === f.runden - 1, darf = letzte || i !== ti;
      if (ph === 'warn' && wurf[i]?.weg && t >= wurf[i].ab && inZone(z.map((q) => ({ ...q, r: q.r + .3, b: q.b + .3 })), b.a.pos)) input = { forward: 1, jump: false, yaw: wurf[i].weg.yaw };
      else if (ph === 'offen' && darf && t >= b.ab) { if (d - .8 > reach - .3) input = { forward: 1, yaw: to }; else if (t >= b.swing + tempo && !(letzte && beide[i] && !beide[1 - i] && schale <= dmg)) { b.swing = t; if (rnd() < skill.trifft) { schale -= dmg; beide[i] = 1; } } }
      if (input.forward) { const ok = (yaw) => { const p = { a: b.a, m: b.m }; for (let k = 0; k < 8; k++) step(p, { forward: 1, jump: true, yaw }); return p.a.pos[1] > m[1] - 1.1 && Math.hypot(p.a.pos[0] - b.a.pos[0], p.a.pos[2] - b.a.pos[2]) > .8; }; const y = [0, .5, -.5, 1, -1, 1.6, -1.6].map((q) => input.yaw + q).find(ok); input = y === undefined ? {} : { forward: 1, jump: true, yaw: y }; }
      step(b, input); if (b.a.pos[1] < m[1] - 4) { sturz++; b.a = { ...b.a, pos: [...near[0]] }; } });
    if (ph === 'offen' && schale <= 0 && (!(f.zusammen && runde === f.runden - 1) || (beide[0] && beide[1]))) { runde++; if (runde >= f.runden) return { sec: t * T, falls, verloren: 0, mut: B[0].hits + B[1].hits, kraft, missed, sturz }; ph = 'ruhe'; at = t; ti = 1 - ti; schale = f.schale; } }
  return { sec: t * T, falls, verloren: 1, mut: B[0].hits + B[1].hits, kraft, missed, sturz }; }
if (process.argv[1].endsWith('waechter.mjs')) {
  console.log('Ausweichen: Anteil der Standplätze, von denen man die Zone rechtzeitig verlässt, und nötige Zeit (Median / 95 %)');
  for (const k of Object.keys(FIGHT)) { const { f, m, cells } = setup(k); const n = []; let bad = 0; for (const c of cells) { const z = zonesOf(f, m, [c, c], 0); const e = inZone(z, c) ? escape(c, z) : { n: 0 }; if (!e || e.n > f.warn - 20) bad++; n.push(e ? e.n * T : 9); } n.sort((a, b) => a - b); console.log(k, cells.length, 'Plätze,', (100 * (1 - bad / cells.length)).toFixed(0) + ' % mit mindestens 1,0 s Reaktionszeit,', n[n.length >> 1].toFixed(2), '/', n[Math.floor(n.length * .95)].toFixed(2), 's von', f.warn * T); }
  const SK = { 'Computer, geübt': { sieht: .95, react: .55, streu: .15, trifft: .9 }, 'Tablet, ungeübt': { sieht: .8, react: .95, streu: .3, trifft: .65 } };
  console.log('\nJe 120 Kämpfe: Dauer Median (90 %) · Muttreffer je Kampf (beide zusammen) · Fälle je Kampf · beide gefallen');
  for (const k of Object.keys(FIGHT)) for (const [s, sk] of Object.entries(SK)) { const line = []; for (const wf of Object.keys(WAFFE)) { const r = Array.from({ length: 120 }, () => fight(k, wf, sk)), sec = r.map((x) => x.sec).sort((a, b) => a - b), avg = (q) => r.reduce((n, x) => n + x[q], 0) / r.length; line.push(`${wf} ${sec[60].toFixed(0)} (${sec[108].toFixed(0)}) s · ${avg('mut').toFixed(1)} · ${avg('falls').toFixed(2)} · ${(100 * avg('verloren')).toFixed(0)} %${avg('sturz') ? ' · Sturz ' + avg('sturz').toFixed(2) : ''}`); } console.log(k.padEnd(12), s.padEnd(16), line.join(' | ')); } }
