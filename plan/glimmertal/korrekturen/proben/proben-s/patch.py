import re,pathlib
G=pathlib.Path('assets/js/os/store/apps/glimmer')
def sub(f,pairs):
    p=G/f;s=p.read_text()
    for a,b in pairs:
        assert s.count(a)==1,(f,a,s.count(a)); s=s.replace(a,b)
    p.write_text(s)
sub('save/world-store.js',[
("""        const state = clone(checkpoint);
        return enqueue(async () => {
          if (!w || state.worldId !== w.worldId) return install(state, []);
          const head = await headFor(state);
          const last = lastRev();
          const batch = state.rev === last ? pending.slice() : [];
""","""        const state = clone(checkpoint);
        const current = !!w && state.worldId === w.worldId && state.rev === lastRev();   // beim Aufruf, nicht nach dem Fingerabdruck
        return enqueue(async () => {
          if (!w || state.worldId !== w.worldId) return install(state, []);
          const head = await headFor(state);
          const last = current ? state.rev : lastRev();
          const batch = current ? pending.filter((d) => d.rev <= state.rev) : [];
          const rest = current ? tail.filter((d) => d.rev > state.rev) : [];
          if (current && w.head.rev > state.rev) {                   // inzwischen weiter verdichtet: nur Beleg und Schnappschuss
            w = await commit((t, rec) => { rec.kept = [...rec.kept.filter((k) => !sameHead(k, head)), proof(head)]; putSnap(t, head, state); prune(t, rec); });
            proofs = ordered([...proofs, head], w.head);
            notify();
            return { ...head };
          }
"""),
("savedAt: now(), rev: state.rev });\n            if (state.rev === last) {","savedAt: now(), rev: rest.length ? rest[rest.length - 1].rev : state.rev });\n            if (state.rev === last) {"),
("          if (state.rev === last) pending.splice(0, batch.length); else pending = [];\n          snap = state;\n          tail = [];",
 "          pending = current ? pending.filter((d) => d.rev > state.rev) : [];\n          snap = state;\n          tail = rest;\n          if (pending.length) schedule();"),
])
sub('state.js',[("  for (const r of delta.records || []) {\n    const value = r.value","  for (const r of delta.records || []) {\n    if (r.collection in Object.prototype || r.id in Object.prototype) throw new Error(`Datensatz ${r.collection}/${r.id}: Name nicht erlaubt`);\n    const value = r.value")])
sub('net/protocol.js',[("isStr(v.collection) && isStr(v.id) && 'value' in v","isStr(v.collection) && isStr(v.id) && !(v.collection in Object.prototype) && !(v.id in Object.prototype) && 'value' in v")])
sub('save/codec.js',[
("  const inBounds = (p)","  if (bounds.min.some((n) => n < -512) || bounds.max.some((n) => n > 512) || bounds.max[1] - bounds.min[1] > 128) fail('bounds', 'bad_bounds', 'zu gross');\n  const inBounds = (p)"),
("    if (!isObj(coll)) fail(`records.${name}`","    if (name in Object.prototype) fail(`records.${name}`, 'bad_records', 'Name nicht erlaubt');\n    if (!isObj(coll)) fail(`records.${name}`"),
("if (v === null) fail(`records.${name}.${id}`, 'bad_record', 'leerer Datensatz (null)');","{\n      if (id in Object.prototype || !isObj(v)) fail(`records.${name}.${id}`, 'bad_record', 'kein Objekt');\n      if (['calendar', 'farmday', 'tradeday'].includes(name) && !(Number.isSafeInteger(v.day) && v.day >= 1)) fail(`records.${name}.${id}`, 'bad_record', 'Tag');\n      if (name === 'purse' && !(Number.isSafeInteger(v.coins) && v.coins >= 0)) fail(`records.${name}.${id}`, 'bad_record', 'Muenzen');\n      if (name === 'energy' && !(isNum(v.value) && isNum(v.max) && v.max > 0 && v.value >= 0 && v.value <= v.max)) fail(`records.${name}.${id}`, 'bad_record', 'Energie');\n    }"),
])
