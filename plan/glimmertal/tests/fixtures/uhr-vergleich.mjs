// Uhrvergleich für 7N: Fingerabdrücke von Uhr, Kalender, Tageswegen, Festen und drei Hofnächten.
//
//   node plan/glimmertal/tests/fixtures/uhr-vergleich.mjs [ausgabe.json]
//
// snapshot({ dayLength }) ruft ohne dayLength genau die Schnittstellen des Basis-Commits 75abb99 auf (timeOf(tick),
// tickAt(d, h, m), createVillage({ world, places }), villageFestival(tick, records)). Mit dayLength reicht es die Tageslänge
// ausdrücklich durch (Schnittstelle ab 7N). Die Datei fixtures/uhr-vergleich-basis.json wurde vor der ersten Änderung am
// Basis-Commit aufgenommen; fixtures/uhr-vergleich-int.json am Integrationsstand 48998d0 ohne 7N (vor dem Zusammenführen,
// dort ändern sich nur die Hofnächte). unit/7n.test.mjs vergleicht beide Aufrufarten mit 14 Minuten dagegen.
// Aufnahme an einem anderen Stand: dessen Teile mit `git archive` in einen leeren Ordner legen, diese Datei dazukopieren und
// dort mit GLIMMER_ROOT=<Ordner> aufrufen.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { mod } from '../lib.mjs';

const load = (file) => import(mod(`glimmer/${file}`));

function digest() {
  const h = createHash('sha256');
  let n = 0;
  return { add(v) { h.update(JSON.stringify(v)); h.update('\n'); n++; }, done: () => ({ n, sha256: h.digest('hex') }) };
}

/** Schritt für Schritt vergleichbare Fingerabdrücke. dayLength: undefined (Aufruf wie am Basis-Commit) oder 10 | 14 | 20. */
export async function snapshot({ dayLength } = {}) {
  const clock = await load('sim/clock.js');
  const { WORLD, blockTable, worldPlaces } = await load('content/catalog.js');
  const { createWorld } = await load('world/chunks.js');
  const { createVillage, villageFestival } = await load('sim/village.js');
  const { default: lindhain, LINDHAIN_ORIGIN, WELL_CELLS, WELL_FROM_MARKET } = await load('content/places/lindhain.js');
  const extra = dayLength === undefined ? [] : [dayLength];
  const timeOf = (tick) => clock.timeOf(tick, ...extra);
  const tickAt = (d, h, m) => clock.tickAt(d, h, m, ...extra);
  const dayTicks = dayLength === undefined ? clock.DAY_TICKS : clock.clockFor(dayLength).dayTicks;
  const out = { dayLength: dayLength ?? null, constants: { TICKS_PER_MINUTE: clock.TICKS_PER_MINUTE, DAY_START: clock.DAY_START, DAY_MINUTES: clock.DAY_MINUTES, DAY_TICKS: clock.DAY_TICKS } };

  // Uhr über zwei Jahre, jeder 61. Schritt, dazu Tagesgrenzen
  let d = digest();
  for (let tick = 0; tick < 2 * 56 * dayTicks; tick += 61) d.add([tick, timeOf(tick)]);
  for (let day = 1; day <= 60; day++) for (const off of [-1, 0, 1]) { const t = day * dayTicks + off; d.add([t, timeOf(t)]); }
  out.timeOf = d.done();

  d = digest();
  for (let day = 1; day <= 3; day++) for (let h = 0; h < 24; h++) for (let m = 0; m < 60; m++) {
    try { d.add([day, h, m, tickAt(day, h, m)]); } catch (err) { d.add([day, h, m, err.name]); }
  }
  out.tickAt = d.done();

  d = digest();
  for (let day = 1; day <= 200; day++) d.add(clock.calendarOf(day));
  out.calendarOf = d.done();

  // Tageswege in Lindhain: Alltag, Fabius-Tag, Fest, Sommer und nach dem Finale. Ohne den Winter: Der Lichterabend liegt seit G21 am
  // Abend. village und festival beider Aufnahmen sind dafür am Stand 252c286d (vor G21, dort noch gleich der alten Aufnahme) neu gemessen.
  const blocks = blockTable();
  const places = [...worldPlaces().filter(({ place }) => place.id !== 'lindhain'), { origin: LINDHAIN_ORIGIN, place: lindhain }];
  // Die Aufnahme stammt aus der Zeit vor dem Brunnen (G15), er verschiebt nur Festplätze. Verglichen wird deshalb ohne ihn.
  const market = lindhain.anchors.find(({ id }) => id === 'market').pos;
  const edits = (WELL_CELLS ?? []).map(([x, y, z]) => ({ pos: [x, y, z].map((n, i) => n + market[i] + WELL_FROM_MARKET[i] + LINDHAIN_ORIGIN[i]), blockId: 'block.air' }));
  const world = createWorld({ meta: { ...WORLD, seed: 277 }, places, blocks, edits });
  const village = createVillage({ world, places, ...(dayLength === undefined ? {} : { dayLength }) });
  const after = { story: { finale: { step: 'frei', done: ['abspann'] } } };
  d = digest();
  for (const day of [1, 3, 12, 15, 26, 40]) {
    const first = tickAt(day, 6, 0);
    for (let tick = first; tick < first + dayTicks; tick += 7) {
      d.add([tick, village.peopleAt(tick, {})]);
      if (day === 1 || day === 12) d.add(village.peopleAt(tick, after));
    }
  }
  out.village = d.done();

  d = digest();
  for (let tick = 0; tick < 42 * dayTicks; tick += 120) {
    d.add([tick, villageFestival(tick), villageFestival(tick, after)]);
  }
  out.festival = d.done();

  // Drei Hofnächte mit den echten Systemen (Tag, Hof, Handel) auf Gastgeberin und Gast
  const { Hofpaar, startWorld, nearBlock } = await import('./jahr.mjs');
  const mock = {
    method(obj, name, fn) {
      const own = Object.getOwnPropertyDescriptor(obj, name);
      obj[name] = fn;
      return { mock: { restore() { if (own) Object.defineProperty(obj, name, own); else delete obj[name]; } } };
    },
  };
  // Die Aufnahme stammt von Inhaltsstand 5. Seine Zahl steht im Fingerabdruck, mit der Uhr hat sie nichts zu tun.
  const start = startWorld(mock);
  start.records.world.info.content = 5;
  const pair = new Hofpaar(start);
  const beds = ['bed.1', 'bed.2'].map((id) => nearBlock(pair, 'block.bed', pair.anchor(id)));
  const hashes = [await pair.compare()];
  for (let i = 0; i < 400; i++) pair.step();
  hashes.push(await pair.compare());
  hashes.push(await pair.night(1, beds));
  hashes.push(await pair.night(2, beds, { late: true }));
  hashes.push(await pair.night(3, beds, { awake: true }));
  for (let i = 0; i < 400; i++) pair.step();
  hashes.push(await pair.compare());
  out.hof = { tick: pair.tick, revisions: pair.revisions, hashes };
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const result = await snapshot();
  const json = `${JSON.stringify(result, null, 2)}\n`;
  if (process.argv[2]) writeFileSync(process.argv[2], json); else process.stdout.write(json);
}
