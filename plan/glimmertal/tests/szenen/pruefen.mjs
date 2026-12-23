// pruefen.mjs — prüft Szenen in Sekunden ohne Browser: Format, Anker, Laufwege, Bild in vier Formaten, Auslöser und Ablauf der Regeln.
//
//   node plan/glimmertal/tests/szenen/pruefen.mjs <szene>… | alle | probe
//
// Fehler enden mit Rückgabewert 1. „Bild“-Zeilen sind Hinweise für das Auge: Sieh dir diese Abschnitte in der Werkstatt an.
import { mod } from '../lib.mjs';
import { sceneWorld, open } from './welt.mjs';
import { PROBE } from './probe.js';
import { bildHinweise } from './sicht.js';

const { allScenes, sceneRefs } = await import(mod('glimmer/scene/list.js'));
const { validateScene, isStop } = await import(mod('glimmer/scene/format.js'));
const { compileScene } = await import(mod('glimmer/scene/timeline.js'));
const { sceneEnv } = await import(mod('glimmer/scene/setting.js'));
const { raycast } = await import(mod('glimmer/world/collision.js'));
const args = process.argv.slice(2), scenes = allScenes(args.some((a) => a.startsWith('probe')) ? PROBE : []);
const wanted = args.flatMap((a) => (a === 'alle' ? allScenes().map((s) => s.id) : a === 'probe' ? PROBE.map((s) => s.id) : [a]));
if (!wanted.length) { console.error(`Aufruf: pruefen.mjs <szene>… | alle | probe\nBekannt: ${scenes.map((s) => s.id).join(', ') || 'noch keine'}`); process.exit(2); }
let bad = 0;
const fail = (id, text) => { bad += 1; console.log(`FEHLER ${id} · ${text}`); };
for (const id of wanted) {
  const s = scenes.find((x) => x.id === id);
  if (!s) { fail(id, 'gibt es nicht (Zeile in content/scenes/index.js?)'); continue; }
  try {
    let world = null, w = null;
    try { world = sceneWorld(s, { scenes }); w = open(world, { scenes }); } catch (err) { fail(id, `Prüfwelt: ${err.message}`); world = sceneWorld({ ...PROBE[0] }, { scenes: [...scenes.filter((x) => x.id !== PROBE[0].id), PROBE[0]] }); w = open(world, { scenes }); }
    const errors = validateScene(s, sceneRefs({ anchors: w.anchors, places: w.setting.places, blocks: w.blocks, scenes }));
    for (const e of errors) fail(id, `${e.path}: ${e.message}`);
    if (errors.length) continue;
    if (!s.after.hug) { const due = w.scene.due(world, w.village); if (due !== id) fail(id, `Auslöser gilt in der Prüfwelt nicht (fällig: ${due ?? 'nichts'})`); }
    const hints = [];
    let line = '';
    for (const peaceful of s.beats.some((b) => b.when) || s.when ? [true, false] : [true]) for (const slot of [0, 1]) {
      const st = sceneWorld(s, { scenes, peaceful }), q = open(st, { scenes }), actorId = q.ids[slot];
      const c = compileScene(s, sceneEnv({ world: q.world, anchor: q.anchor, raycast: (o, d, max) => raycast(q.world, o, d, max), records: st.records, actors: st.actors, actorId, people: q.village.peopleAt(st.clock.tick, st.records) }));
      for (const x of c.warnings ?? []) fail(id, `${x.path}: ${x.message}`);
      if (peaceful && !slot) { const on = c.beats.filter((b) => !b.off), sum = on.reduce((a, b) => a + b.dur, 0); line = `${on.length} Abschnitte, ${on.filter((b) => isStop(b.raw, s)).length} mit Tippen, etwa ${Math.round(sum)} s`; }
      for (const h of bildHinweise(c)) { const text = `Abschnitt ${h.beat} · ${h.format}: ${h.text}`; if (!hints.includes(text)) hints.push(text); }
    }
    console.log(`ok     ${id} · ${s.name} · ${line}`);
    for (const h of hints) console.log(`Bild   ${id} · ${h}`);
  } catch (err) { fail(id, err.stack.split('\n').slice(0, 3).join(' | ')); }
}
console.log(bad ? `${bad} Fehler` : 'alles in Ordnung');
process.exit(bad ? 1 : 0);
