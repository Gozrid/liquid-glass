// store-contract.mjs — Prüfreihe für die Schnittstelle des Weltspeichers (technik.md 9.2). Ohne Importe: läuft in Node und,
// vom Testserver geladen, im Browser. Dieselben Fälle gelten für den Speicherersatz (memory-store.mjs) und für
// save/world-store.js auf IndexedDB.
//
// storeCases(env) → [{ name, run() → Promise }…]
//   env.profile()            → { library() → Promise<library> }   ein frisches Profil; jeder Aufruf von library() ist ein
//                              „Neustart“: eine neue Bibliothek auf demselben dauerhaften Bestand
//   env.newWorld(name?)      → Checkpoint der Revision 0 (zwei Figuren), jedes Mal eine neue Welt-ID
//   env.applyDeltas, env.hashState      aus state.js
// sampleDeltas(checkpoint, n, from?) → n lückenlose Deltas ab der Revision des Stands (Blöcke und Datensätze)

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function ok(value, message) { if (!value) throw new Error(`Speichervertrag: ${message}`); }
function eq(actual, expected, message) { if (!same(actual, expected)) throw new Error(`Speichervertrag: ${message}\n  erhalten: ${JSON.stringify(actual)}\n  erwartet: ${JSON.stringify(expected)}`); }
async function fails(fn, code, message) {
  try { await fn(); } catch (err) { if (err?.code === code) return; throw new Error(`Speichervertrag: ${message} – Fehler „${err?.code ?? err}“ statt „${code}“`); }
  throw new Error(`Speichervertrag: ${message} – kein Fehler, erwartet „${code}“`);
}

/** n lückenlose Deltas: abwechselnd ein Block samt Inventar, ein reiner Datensatz und die Uhr. */
export function sampleDeltas(checkpoint, n, from = checkpoint.rev) {
  const actorId = Object.keys(checkpoint.actors)[0];
  const out = [];
  for (let i = 0; i < n; i++) {
    const rev = from + i + 1;
    const delta = { worldId: checkpoint.worldId, prevRev: rev - 1, rev, cause: { actorId, actionId: rev }, blocks: [], records: [] };
    if (rev % 3 === 1) {
      delta.blocks.push({ pos: [rev % 7, 20 + (rev % 3), -(rev % 5)], blockId: rev % 2 ? 'block.plank' : 'block.stone' });
      delta.records.push({ collection: 'inventory', id: actorId, value: { items: { 'block.plank': 100 - rev } } });
    } else if (rev % 3 === 2) {
      delta.records.push({ collection: 'note', id: `n${rev % 4}`, value: rev % 8 === 2 ? null : { text: `Eintrag ${rev}` } });
    } else {
      delta.cause = 'sim.flush';
      delta.records.push({ collection: 'clock', id: 'world', value: { tick: rev * 40 } });
    }
    delta.records.push({ collection: 'lastActions', id: actorId, value: { actionId: rev, accepted: true, reason: null, rev } });
    out.push(delta);
  }
  return out;
}

export function storeCases(env) {
  const { applyDeltas, hashState } = env;
  const headOf = async (state) => ({ worldId: state.worldId, rev: state.rev, hash: await hashState(state) });
  const actorOf = (cp, n = 0) => Object.keys(cp.actors)[n];

  return [
    { name: 'anlegen, auflisten, doppelt anlegen', async run() {
      const lib = await env.profile().library();
      const cp = env.newWorld('Unser Hof');
      const store = await lib.create(cp, { actorId: actorOf(cp) });
      eq(store.head(), await headOf(cp), 'Kopf nach dem Anlegen');
      eq(store.actorId(), actorOf(cp), 'Figur nach dem Anlegen');
      eq(await store.exportState(), cp, 'exportState liefert den angelegten Stand');
      const list = await lib.list();
      eq(list.length, 1, 'eine Welt in der Liste');
      eq([list[0].worldId, list[0].name, list[0].head, list[0].actorId, list[0].confirmed], [cp.worldId, 'Unser Hof', await headOf(cp), actorOf(cp), null], 'Listeneintrag');
      ok(Number.isFinite(list[0].savedAt), 'savedAt ist eine Zeit');
      await fails(() => lib.create(cp), 'exists', 'zweites Anlegen derselben Welt');
      eq(await lib.open('w-gibt-es-nicht'), null, 'unbekannte Welt öffnen');
    } },

    { name: 'Journal überlebt den Neustart, gleicher Fingerabdruck', async run() {
      const profile = env.profile();
      const cp = env.newWorld();
      const deltas = sampleDeltas(cp, 25);
      const lib = await profile.library();
      const store = await lib.create(cp, { actorId: actorOf(cp) });
      for (const d of deltas) store.append(d);
      eq(store.status().rev, 25, 'status().rev nennt die letzte vorgemerkte Revision');
      await store.flush();
      eq(store.status().pending, 0, 'nach flush steht nichts mehr aus');
      store.close(); lib.close();

      const lib2 = await profile.library();
      const again = await lib2.open(cp.worldId);
      const want = applyDeltas(cp, deltas);
      eq(again.head(), await headOf(want), 'Kopf nach dem Neustart liegt an der letzten Revision');
      eq(await again.exportState(), want, 'Stand nach dem Neustart');
      eq(again.actorId(), actorOf(cp), 'Figur nach dem Neustart');
      eq((await lib2.list())[0].head, await headOf(want), 'Liste nennt den neuen Kopf');
    } },

    { name: 'Vorgänger, hashAt und deltas', async run() {
      const lib = await env.profile().library();
      const cp = env.newWorld();
      const deltas = sampleDeltas(cp, 12);
      const store = await lib.create(cp, { actorId: actorOf(cp) });
      for (const d of deltas) store.append(d);
      await store.flush();
      const mid = applyDeltas(cp, deltas.slice(0, 7));
      const zero = await hashState(cp);
      eq(await store.hashAt(7), await hashState(mid), 'hashAt mitten im Journal');
      eq(await store.hashAt(0), await hashState(cp), 'hashAt am Schnappschuss');
      eq(await store.hashAt(13), null, 'hashAt hinter dem Verlauf');
      eq(await store.deltas(4, 9), deltas.slice(4, 9), 'deltas(4, 9) liefert die Revisionen 5 bis 9');
      eq(await store.deltas(12, 12), [], 'deltas ohne Abstand');
      eq(await store.deltas(3, 20), null, 'deltas über das Ende hinaus');
      const full = applyDeltas(cp, deltas);
      const head = await store.put(full);
      eq(head, await headOf(full), 'put am Ende des Journals');
      const anc = await store.ancestors();
      eq(anc[0], { rev: 12, hash: head.hash }, 'neuester Vorgänger ist der Kopf');
      ok(anc.some((a) => a.rev === 0 && a.hash === zero), 'der erste Stand bleibt als Vorgänger belegt');
      eq(await store.deltas(4, 9), deltas.slice(4, 9), 'deltas bleiben nach dem Schnappschuss abrufbar');
      eq(await store.hashAt(7), await hashState(mid), 'hashAt bleibt nach dem Schnappschuss');
    } },

    { name: 'Lücke und fremde Welt beim Vormerken', async run() {
      const lib = await env.profile().library();
      const cp = env.newWorld();
      const deltas = sampleDeltas(cp, 4);
      const store = await lib.create(cp, { actorId: actorOf(cp) });
      store.append(deltas[0]);
      let code = null;
      try { store.append(deltas[2]); } catch (err) { code = err?.code; }
      eq(code, 'gap', 'append mit Lücke wirft sofort');
      code = null;
      try { store.append({ ...deltas[1], worldId: 'w-fremd' }); } catch (err) { code = err?.code; }
      eq(code, 'wrong_world', 'append einer fremden Welt wirft sofort');
      store.append(deltas[1]);
      await store.flush();
      eq(store.status().rev, 2, 'die gültigen Deltas sind vorgemerkt');
      eq(await store.exportState(), cp, 'exportState bleibt beim letzten Schnappschuss');
      eq(store.head().rev, 0, 'head bleibt beim letzten Schnappschuss');
    } },

    { name: 'put vor dem Ende beginnt den Verlauf neu, put dahinter lässt die Vorgänger stehen', async run() {
      const lib = await env.profile().library();
      const cp = env.newWorld();
      const deltas = sampleDeltas(cp, 10);
      const store = await lib.create(cp, { actorId: actorOf(cp) });
      for (const d of deltas.slice(0, 6)) store.append(d);
      await store.flush();
      const ahead = applyDeltas(cp, deltas);                              // Revision 10, das Journal kennt nur 1 bis 6
      await store.put(ahead);
      eq(store.head().rev, 10, 'put hinter dem Journal');
      ok((await store.ancestors()).some((a) => a.rev === 0), 'Vorgänger bleiben bei put hinter dem Journal');
      eq(await store.deltas(6, 10), null, 'über die Lücke gibt es keine Deltas');
      const back = applyDeltas(cp, deltas.slice(0, 3));
      await store.put(back);
      eq(store.head(), await headOf(back), 'put vor dem Ende');
      eq(await store.ancestors(), [{ rev: 3, hash: store.head().hash }], 'der Verlauf beginnt neu');
      eq(store.status().rev, 3, 'das Journal ist geleert');
    } },

    { name: 'Gastprofil: leer, vollständiger Stand, Deltas, Bindung der Figur', async run() {
      const profile = env.profile();
      const cp = env.newWorld('Hof der anderen');
      const deltas = sampleDeltas(cp, 9);
      const lib = await profile.library();
      const guest = lib.guest();
      eq([guest.head(), guest.actorId(), guest.peek()], [null, null, null], 'leerer Gastspeicher');
      eq(await guest.use(cp.worldId), null, 'use einer unbekannten Welt');
      const at4 = applyDeltas(cp, deltas.slice(0, 4));
      const far = [{ rev: 0, hash: await hashState(cp) }];
      eq(await guest.importState(at4, { ancestors: far }), await headOf(at4), 'importState liefert den Kopf');
      guest.bind(actorOf(cp, 1));
      eq(await guest.ancestors(), [{ rev: 4, hash: guest.head().hash }, ...far], 'übernommene Vorgänger');
      eq(await guest.importDeltas(deltas.slice(4)), await headOf(applyDeltas(cp, deltas)), 'importDeltas liefert den neuen Kopf');
      eq(await guest.exportState(), applyDeltas(cp, deltas), 'Stand nach importDeltas');
      await fails(() => guest.importDeltas([deltas[2]]), 'gap', 'importDeltas mit Lücke');
      guest.close(); lib.close();

      const lib2 = await profile.library();
      const again = lib2.guest();
      eq(await again.use(cp.worldId), await headOf(applyDeltas(cp, deltas)), 'use findet die Welt nach dem Neustart');
      eq(again.actorId(), actorOf(cp, 1), 'die gebundene Figur gehört zum Profil');
      eq((await lib2.list())[0].name, 'Hof der anderen', 'Name aus dem Stand');
    } },

    { name: 'gemeinsam bestätigter Kopf', async run() {
      const profile = env.profile();
      const cp = env.newWorld();
      const lib = await profile.library();
      const store = await lib.create(cp, { actorId: actorOf(cp) });
      eq(store.confirmed(), null, 'anfangs nichts bestätigt');
      await fails(() => store.confirm({ worldId: cp.worldId, rev: 5, hash: 'x' }), 'unknown_head', 'unbelegten Kopf bestätigen');
      await store.confirm(store.head());
      eq(store.confirmed(), store.head(), 'bestätigter Kopf');
      const deltas = sampleDeltas(cp, 3);
      for (const d of deltas) store.append(d);
      await store.put(applyDeltas(cp, deltas));
      eq(store.confirmed().rev, 0, 'der bestätigte Kopf bleibt beim Weiterspielen stehen');
      store.close(); lib.close();
      const lib2 = await profile.library();
      eq((await lib2.list())[0].confirmed, await headOf(cp), 'bestätigter Kopf nach dem Neustart');
      ok((await (await lib2.open(cp.worldId)).ancestors()).some((a) => a.rev === 0), 'der bestätigte Stand bleibt als Vorgänger belegt');
    } },

    { name: 'eigene Kopie bewahren (fork) und Welt löschen', async run() {
      const lib = await env.profile().library();
      const cp = env.newWorld('Hof');
      const deltas = sampleDeltas(cp, 5);
      const store = await lib.create(cp, { actorId: actorOf(cp) });
      for (const d of deltas) store.append(d);
      await store.flush();
      const info = await store.fork();
      ok(info.worldId && info.worldId !== cp.worldId, 'die Kopie hat eine neue Welt-ID');
      eq(info.head.rev, 5, 'die Kopie liegt an der letzten Revision');
      eq(info.actorId, actorOf(cp), 'die Kopie behält die Figur');
      ok(info.name !== 'Hof' && info.name.includes('Hof'), 'die Kopie ist am Namen erkennbar');
      const copy = await lib.open(info.worldId);
      const state = await copy.exportState();
      eq(state.blockEdits, applyDeltas(cp, deltas).blockEdits, 'die Kopie enthält dieselben Blöcke');
      eq(copy.head().hash, await hashState(state), 'Kopf der Kopie passt zu ihrem Stand');
      eq((await lib.list()).length, 2, 'beide Welten stehen in der Liste');
      eq(await lib.remove(info.worldId), true, 'löschen');
      eq(await lib.remove(info.worldId), false, 'erneut löschen');
      eq((await lib.list()).map((w) => w.worldId), [cp.worldId], 'das Original bleibt');
    } },

    { name: 'Datei-Rundlauf zwischen zwei Profilen', async run() {
      const a = await env.profile().library();
      const b = await env.profile().library();
      const cp = env.newWorld('Reisehof');
      const deltas = sampleDeltas(cp, 8);
      const store = await a.create(cp, { actorId: actorOf(cp) });
      for (const d of deltas) store.append(d);
      await store.flush();
      const text = await a.exportWorld(cp.worldId);
      ok(typeof text === 'string' && text.length > 0, 'exportWorld liefert Text');
      const info = await b.importWorld(text);
      eq([info.worldId, info.name, info.actorId], [cp.worldId, 'Reisehof', null], 'importierte Welt ohne Figurenbindung');
      eq(info.head, await headOf(applyDeltas(cp, deltas)), 'gleicher Fingerabdruck nach dem Rundlauf');
      await fails(() => b.importWorld(text), 'exists', 'zweiter Import derselben Welt');
      eq((await b.importWorld(text, { replace: true })).head, info.head, 'Import mit Ersetzen');
      await fails(() => b.importWorld('{"kein":"hof"}'), 'invalid_file', 'fremde Datei');
      await fails(() => b.importWorld('kein json'), 'invalid_file', 'kaputte Datei');
      eq((await b.list()).length, 1, 'ein fehlgeschlagener Import ändert nichts');
    } },
  ];
}
