// bauten.mjs — Stehen die Dorfbauten in einer Szene im Weg? (Korrekturen G25, G14) Spielt jede Szene ohne und mit allen Bauten und nennt, was durch sie dazukommt.
//
//   node plan/glimmertal/tests/szenen/bauten.mjs <szene>… | alle        pruefen.mjs ruft dieselbe Prüfung für jede Szene mit auf
//
// bautenProbleme(szene, scenes) → [Text…]   leer: Kein Bau verdeckt jemanden, steht dicht vor der Kamera, im Weg einer Figur oder erzeugt einen Bildhinweis
import { mod } from '../lib.mjs';
import { sceneWorld, open } from './welt.mjs';
import { bautenHinweise } from './sicht.js';

const { compileScene } = await import(mod('glimmer/scene/timeline.js'));
const { sceneEnv } = await import(mod('glimmer/scene/setting.js'));
const { raycast } = await import(mod('glimmer/world/collision.js'));

/** Hier ist der Bau selbst das Motiv: Die Tafel hängt über Heddas Bank. */
const MOTIV = { 'neben.hedda': ['bank'] };

export function bautenProbleme(s, scenes) {
  if (s.after.hug) return [];                                   // spielt, wo die beiden gerade stehen
  const out = new Set();
  for (const slot of [0, 1]) {
    const [ohne, mit] = [false, true].map((builds) => {
      const st = sceneWorld(s, { scenes, builds }), q = open(st, { scenes });
      return { st, c: compileScene(s, sceneEnv({ world: q.world, anchor: q.anchor, raycast: (o, d, max) => raycast(q.world, o, d, max), records: st.records, actors: st.actors, actorId: q.ids[slot], people: q.village.peopleAt(st.clock.tick, st.records) })) };
    });
    for (const text of bautenHinweise(ohne.c, mit.c, mit.st.builtCells, { motiv: MOTIV[s.id] })) out.add(text);
  }
  return [...out];
}

if (process.argv[1]?.endsWith('bauten.mjs')) {
  const { allScenes } = await import(mod('glimmer/scene/list.js'));
  const scenes = allScenes(), args = process.argv.slice(2), ids = args.includes('alle') ? scenes.map((s) => s.id) : args;
  let bad = 0;
  for (const s of scenes.filter((x) => ids.includes(x.id))) { const list = bautenProbleme(s, scenes); bad += list.length; console.log(`${list.length ? 'FEHLER' : 'ok    '} ${s.id}`); for (const text of list) console.log(`       ${text}`); }
  console.log(bad ? `${bad} Stellen` : 'kein Bau stört');
  process.exit(bad || !ids.length ? 1 : 0);
}
