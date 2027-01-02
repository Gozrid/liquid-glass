// dorf-hilfen.mjs — Hilfen für Kapitelschritte, die in Lindhain oder am Hof gelöst werden (Korrekturen G4 bis G6): hingehen, „Reden“ wählen, etwas übergeben, säen, die neue Gabe ausprobieren.
//
// daytime(pair)                         außerhalb von 8 bis 15 Uhr den nächsten Morgen stellen: Dann stehen alle an ihrem Arbeitsplatz
// talkTo(p, personId, { walk?, open? }) zur Person gehen, ansehen, mit Q ansprechen; das Dorffenster ist danach offen
// say(p, personId, { walk?, note? })    ansprechen, „Reden“ wählen, Fenster schließen → der gehörte Satz (Rohtext). Brauchte es mehrere Anläufe,
//                                       meldet note das, ohne Angabe die Konsole
// visit(pair, chapterId, stepId, …)     den Gesprächsschritt auftakt oder heimkehr lösen, danach steht der nächste Schritt auf beiden Geräten.
//                                       Schritte mit Zustimmung (Brannik nimmt das Glimmererz): beide gehen hin und drücken „Geben“
// deed(pair, chapterId, stepId, { by?, walk?, note? })   den Schritt saat oder probe am Hof lösen (G6, G5): by geht hin, sucht sich eine Zelle Wiese
//                                       und handelt über die Regeln der Partie (d.request); danach steht der nächste Schritt auf beiden Geräten.
//                                       Die Quelle vom Spiegelsee kommt, wie die Anzeige es sagt, in ein Loch und bleibt dort. Läuft sie über, bricht deed ab.
//                                       Im Dämmermoor folgt darauf die Nacht: Uhr auf den nächsten Morgen. Die Bedienung selbst prüft k29.mjs
// festAim(p, { walk?, keep? })         zum Fest am Fadenkreuz: freien Blick auf Platzmitte oder Brunnen suchen → d.use(). keep: erst von hier aus
// contribute(p, { walk?, itemId? })     zum Fest beitragen (G21): „Benutzen“, bei Auswahl die Tafel. Ohne Passendes die Leihgabe → { itemId, verb }
// lightLamp(p, { walk?, before? })      Lichterabend: den Faden mit T auf die große Laterne über dem Brunnen (ohne Brunnen: auf der Platzmitte) halten, bis der gemeinsame Moment kommt
// evening(pair, note?)                  vor 18 Uhr die Uhr auf 18 Uhr stellen (Schritt glimmerfaden, G6)
// walk(p, ziel, { near }) ist austauschbar, Vorgabe go aus 7q-hilfen.mjs.
import { mod } from '../lib.mjs';
import { dbg, until } from './1i-licht-mess.mjs';
import { face } from './2i-hof-hilfen.mjs';
import { agreeHere, confirmed, node, wait } from './6i-hilfen.mjs';
import { anchorCell, center, clockTo, go, standNear, step } from './7q-hilfen.mjs';

const { festLight } = await import(mod('glimmer/content/people/festbeitrag.js'));
const { WELL_FROM_MARKET } = await import(mod('glimmer/content/places/lindhain.js'));
const { STORY_CHAPTERS } = await import(mod('glimmer/content/catalog.js'));
export const village = '[data-view="village"]:not([hidden])';

export async function daytime(pair, note = () => {}) {
  const now = await dbg(pair[0], (d) => d.time());
  if (now.hour >= 8 && now.hour < 15) return;
  const day = now.hour >= 15 ? now.day + 1 : now.day;
  note(`Uhr auf Tag ${day}, 8 Uhr gestellt (es war Tag ${now.day}, ${now.hour} Uhr)`);
  const roles = await Promise.all(pair.map((p) => dbg(p, (d) => d.role)));
  await clockTo(pair, pair[roles.indexOf('host')], day, 8);
}

export async function talkTo(p, personId, { walk = go, open = true } = {}) {
  const where = () => dbg(p, (d, id) => d.people().find((e) => e.id === id)?.pos ?? null, personId);
  // erst in die Nähe des Arbeitsplatzes: Aus der Ferne sind Dorf und Weg vielleicht noch nicht geladen
  const work = await anchorCell(p, 'lindhain', `work.${personId}`);
  if (await dbg(p, (d, c) => Math.hypot(d.me().pos[0] - c[0], d.me().pos[2] - c[2]) > 12, work)) await walk(p, center(work), { near: 6 });
  for (let i = 0; i < 10; i++) {
    const at = await where();
    if (!at) throw new Error(`${personId} ist nicht im Dorf`);
    const spots = await standNear(p, at.map(Math.floor), { min: 1, max: 2.6 });
    if (spots.length && !await walk(p, spots[i % Math.min(spots.length, 8)]).then(() => true, () => false)) continue;
    const now = await where();
    await face(p, [now[0], now[1] + 1.1, now[2]]);
    if (!await until(p, (d, id) => d.use()?.panel === 'village' && d.use().personId === id, personId, 2000)) continue;
    if (!open) return;
    await p.page.keyboard.press('KeyQ');
    await node(p, village).waitFor();
    return;
  }
  throw new Error(`${personId} nicht im Blick`);
}

export async function say(p, personId, { walk = go, note = (text) => console.log(`     ${text}`) } = {}) {
  // Wer gerade unterwegs ist, geht weiter: Ab der Reichweite schließt das Spiel das Fenster. Dann hinterher und noch einmal ansprechen
  let n = 1;
  for (; ; n++) {
    await talkTo(p, personId, { walk });
    const gone = await confirmed(p, () => node(p, `${village} [data-key="village.talk:"]`).click({ timeout: 4000 })).then(() => null, (err) => err);
    if (!gone) break;
    if (n === 3 || await node(p, village).isVisible()) throw gone;
  }
  if (n > 1) note(`say: ${personId} ging weiter, „Reden“ traf beim ${n}. Anlauf`);
  const text = await dbg(p, (d) => d.records().villageTalk?.[d.actorId]?.text ?? '');
  // Löst das Gespräch eine Szene aus, schließt sie das Fenster selbst
  if (await node(p, village).isVisible()) await node(p, `${village} [data-act="close"]`).click({ timeout: 3000 }).catch(() => {});
  await node(p, village).waitFor({ state: 'hidden' });
  return text;
}

const FEST_SPOTS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 2], [-2, 0], [0, 2], [0, -2]];
export async function festAim(p, { walk = go, keep = false } = {}) {
  const m = await anchorCell(p, 'lindhain', 'market'), aims = [[m[0] + 0.5, m[1] - 0.05, m[2] + 0.5], [m[0] + 2.02, m[1] + 0.6, m[2] + 0.5]];
  for (const spot of keep ? [null, ...FEST_SPOTS] : FEST_SPOTS) {
    if (spot && !await walk(p, [m[0] + spot[0] + 0.5, m[1], m[2] + spot[1] + 0.5]).then(() => true, () => false)) continue;
    for (const at of aims) {
      await face(p, at);
      const use = await until(p, (d) => { const u = d.use(); return u && (u.kind === 'village.festival' || (u.panel === 'village' && !u.personId)) ? u : null; }, null, 1500);
      if (use) return use;
    }
  }
  throw new Error('Fest: weder Platzmitte noch Brunnen frei im Blick');
}

export async function contribute(p, { walk = go, itemId = null, keep = false, before = async () => {} } = {}) {
  const use = await festAim(p, { walk, keep });
  await before(use);
  const by = (note) => until(p, (d) => Object.values(d.records().villageFestival).find((v) => v.day === d.day())?.by?.[d.actorId] ?? null, null, note);
  if (use.panel) {
    await p.page.keyboard.press('KeyQ');
    await node(p, village).waitFor();
    const list = node(p, `${village} [data-key^="village.festival:"]`);
    await confirmed(p, () => (itemId ? node(p, `${village} [data-key="village.festival:${itemId}"]`) : list.first()).click());
    const close = node(p, `${village} [data-act="close"]`);
    if (await close.isVisible()) await close.click({ timeout: 3000 }).catch(() => {});
    await node(p, village).waitFor({ state: 'hidden' });
  } else await confirmed(p, () => p.page.keyboard.press('KeyQ'));
  const got = await by(8000);
  if (!got) throw new Error('Fest: Beitrag nicht vermerkt');
  return { itemId: got, verb: use.verb };
}

export async function lightLamp(p, { walk = go, before = async () => {} } = {}) {
  const m = await anchorCell(p, 'lindhain', 'market');
  const light = festLight({ market: m, well: await dbg(p, (d, c) => d.block(...c) === 'block.water', m.map((v, i) => v + WELL_FROM_MARKET[i])) });
  for (const [dx, dz] of [[-2, 2], [-2, -2], [-3, 0], [-1, 4], [-4, 2], [0, 5]]) {
    if (!await walk(p, [m[0] + dx + 0.5, m[1], m[2] + dz + 0.5]).then(() => true, () => false)) continue;
    await face(p, light);
    // Der Blickstrahl folgt erst mit dem nächsten Bild, vorher ginge der Faden in die alte Richtung
    await p.page.evaluate(() => new Promise((done) => { let n = 4; const next = () => (n-- ? requestAnimationFrame(next) : done()); next(); }));
    await before();
    await p.page.keyboard.press('KeyT');
    if (await until(p, (d) => Object.values(d.records().villageFestival).some((v) => v.day === d.day() && Number.isSafeInteger(v.shared)), null, 4000)) return;
    if (await dbg(p, (d) => !!d.thread())) await p.page.keyboard.press('KeyT');
  }
  throw new Error('Lichterabend: Der Faden trifft die große Laterne nicht');
}

export async function visit(pair, chapterId, stepId, { by = pair[0], walk = go, note } = {}) {
  await step(pair, chapterId, stepId);
  const s = STORY_CHAPTERS[chapterId].steps.find((x) => x.id === stepId);
  const personId = s.mark.anchorId.replace('work.', '');
  await daytime(pair, note);
  if (s.when?.op !== 'did') {
    const at = center(await anchorCell(by, s.mark.placeId, s.mark.anchorId));
    await Promise.all(pair.map((p, i) => walk(p, at, { near: 1.4 + i * 0.6 })));
    for (const p of pair) {
      const verb = await wait(p, (d) => d.step()?.use?.verb ?? null, null, 4000);
      if (verb !== s.use.verb) throw new Error(`Schritt ${chapterId}/${stepId} zeigt „${verb}“ statt „${s.use.verb}“`);
      await agreeHere(p);
    }
    await step(pair, chapterId, s.next);
    return null;
  }
  const text = await say(by, personId, { walk, note });
  await step(pair, chapterId, s.next);
  return text;
}

const hostOf = async (pair) => pair[(await Promise.all(pair.map((p) => dbg(p, (d) => d.role)))).indexOf('host')];

export async function evening(pair, note = () => {}) {
  const now = await dbg(pair[0], (d) => d.time());
  if (now.hour >= 18 || now.hour < 6) return;
  note(`Uhr auf Tag ${now.day}, 18 Uhr gestellt (es war ${now.hour} Uhr)`);
  await clockTo(pair, await hostOf(pair), now.day, 18);
}

/** Eine Zelle Wiese in Reichweite mit freier Sicht und Luft darüber, neben der Figur. */
const meadow = (p) => dbg(p, (d) => {
  const [x, y, z] = d.me().pos.map(Math.floor), other = d.other()?.pos.map(Math.floor);
  for (let r = 2; r <= 3; r++) for (let i = -r; i <= r; i++) for (let k = -r; k <= r; k++) for (const h of [0, 1, -1]) {
    if (Math.max(Math.abs(i), Math.abs(k)) !== r) continue;
    const c = [x + i, y - 1 + h, z + k];
    if (d.block(...c) === 'block.grass' && d.block(c[0], c[1] + 1, c[2]) === 'block.air' && d.block(c[0], c[1] + 2, c[2]) === 'block.air'
      && !(other && other[0] === c[0] && other[2] === c[2])) return c;
  }
  return null;
});

export async function toMeadow(p, walk = go) {
  const home = await anchorCell(p, 'weidenhang', 'path.start');
  if (await dbg(p, (d, c) => Math.hypot(d.me().pos[0] - c[0], d.me().pos[2] - c[2]) > 9, home)) await walk(p, center(home), { near: 2 });
  const here = await meadow(p);
  if (here) return here;
  for (const spot of await standNear(p, home, { min: 2, max: 9 })) {
    if (!await walk(p, spot).then(() => true, () => false)) continue;
    const cell = await meadow(p);
    if (cell) return cell;
  }
  throw new Error('keine freie Wiese am Hof');
}

export async function deed(pair, chapterId, stepId, { by = pair[0], walk = go, note } = {}) {
  await step(pair, chapterId, stepId);
  const { when, next } = STORY_CHAPTERS[chapterId].steps.find((x) => x.id === stepId);
  const cell = await toMeadow(by, walk), above = [cell[0], cell[1] + 1, cell[2]];
  const send = (kind, payload) => confirmed(by, () => dbg(by, (d, [k, x]) => d.request(k, x), [kind, payload]));
  if (when.kind === 'farm.sow') {
    const seed = await dbg(by, async (d) => {
      const { CROPS } = await import(new URL('assets/js/os/store/apps/glimmer/content/farm.js', document.baseURI).href);
      const { calendarOf } = await import(new URL('assets/js/os/store/apps/glimmer/sim/clock.js', document.baseURI).href);
      const { season } = calendarOf(d.time().day);
      return CROPS.find((c) => !c.glimmer && (c.plant ?? c.seasons).includes(season) && d.items()[c.seed] > 0)?.seed ?? null;
    });
    if (!seed) throw new Error('keine passende Saat in der Tasche');
    await send('farm.till', { pos: cell });
    await send('farm.sow', { pos: cell, itemId: seed });
  } else if (when.kind === 'gift.water') {
    if (!await until(by, (d) => /^Grabt neben dem Beet ein Loch/.test(d.step()?.tip), null, 5000)) throw new Error(`die Anzeige schickt niemanden zum Graben: ${await dbg(by, (d) => d.step()?.tip)}`);
    const cells = await dbg(by, (d) => { d.settleWater(); return d.water().cells; });
    await send('block.remove', { pos: cell });
    await send('gift.water', { pos: cell, mode: 'source' });
    const more = await dbg(by, (d) => { d.settleWater(); return d.water().cells; }) - cells;
    if (more !== 1) throw new Error(`die Quelle im Loch ${cell} läuft über: ${more} Zellen`);
  } else if (when.kind === 'form.place') await send('form.place', { from: above, to: above, blockId: 'block.plank' });
  else await send(when.kind, { pos: when.kind === 'gift.stone' ? cell : above, mode: { 'gift.stone': 'raise', 'gift.light': 'plant' }[when.kind] });
  await step(pair, chapterId, next);
  if (STORY_CHAPTERS[chapterId].steps.find((x) => x.id === next).when?.op !== 'newDay') return;
  const { day } = await dbg(by, (d) => d.time());
  (note ?? (() => {}))(`Uhr auf Tag ${day + 1}, 8 Uhr gestellt (die Nacht der Lichtsaat)`);
  await clockTo(pair, await hostOf(pair), day + 1, 8);
  await send('story.peaceful', { enabled: await dbg(by, (d) => d.records().storySettings?.main?.peaceful === true) });
  await step(pair, chapterId, 'heimkehr');
}
