// G6 · Neue Reihenfolge des Prologs in laufenden Welten (korrekturen.md, Paket k29). Vertrag: index.js in diesem Ordner.
// Bis Inhaltsstand 5 kam `glimmerfaden` gleich nach der Landung. Wer genau dort steht, geht auf `saat` zurück, sonst fielen das Beet und
// Heddas Auftrag aus. Eine schon gegebene Zustimmung verfällt, sie galt einem anderen Augenblick. Alle anderen Stände führt nextRecord in
// sim/story.js weiter: Es überspringt, was schon in done steht.

function run(ctx) {
  const rec = ctx.state.records.story?.prolog;
  if (rec?.step !== 'glimmerfaden') return null;
  const { votes, ...rest } = rec;
  return { records: [{ collection: 'story', id: 'prolog', value: { ...rest, step: 'saat' } }] };
}

export default Object.freeze({ id: 'g6', needs: Object.freeze([]), run });
