// dorf-hilfen.mjs — Hilfen für Kapitelschritte, die in Lindhain gelöst werden (Korrekturen G4): hingehen, „Reden“ wählen, etwas übergeben.
//
// daytime(pair)                         außerhalb von 8 bis 15 Uhr den nächsten Morgen stellen: Dann stehen alle an ihrem Arbeitsplatz
// talkTo(p, personId, { walk?, open? }) zur Person gehen, ansehen, mit Q ansprechen; das Dorffenster ist danach offen
// say(p, personId, { walk? })           ansprechen, „Reden“ wählen, Fenster schließen → der gehörte Satz (Rohtext)
// visit(pair, chapterId, stepId, …)     den Gesprächsschritt auftakt oder heimkehr lösen, danach steht der nächste Schritt auf beiden Geräten.
//                                       Schritte mit Zustimmung (Brannik nimmt das Glimmererz): beide gehen hin und drücken „Geben“
// walk(p, ziel, { near }) ist austauschbar, Vorgabe go aus 7q-hilfen.mjs.
import { mod } from '../lib.mjs';
import { dbg, until } from './1i-licht-mess.mjs';
import { face } from './2i-hof-hilfen.mjs';
import { agreeHere, confirmed, node, wait } from './6i-hilfen.mjs';
import { anchorCell, center, clockTo, go, standNear, step } from './7q-hilfen.mjs';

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

export async function say(p, personId, { walk = go } = {}) {
  await talkTo(p, personId, { walk });
  await confirmed(p, () => node(p, `${village} [data-key="village.talk:"]`).click());
  const text = await dbg(p, (d) => d.records().villageTalk?.[d.actorId]?.text ?? '');
  // Löst das Gespräch eine Szene aus, schließt sie das Fenster selbst
  if (await node(p, village).isVisible()) await node(p, `${village} [data-act="close"]`).click({ timeout: 3000 }).catch(() => {});
  await node(p, village).waitFor({ state: 'hidden' });
  return text;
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
  const text = await say(by, personId, { walk });
  await step(pair, chapterId, s.next);
  return text;
}
