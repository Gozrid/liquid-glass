// Ein Jahr danach: Lindhain nach dem Finale. Beginnt, sobald story.finale.done den Schritt abspann enthält (technik.md 15.4).
// jahr endet mit dem ersten Gespräch im Dorf (G22: Geschichten zählen schon vorher), geschichten mit der zwölften Nebengeschichte
// (sideStory[personId].reward, sim/village.js). Besuchte Feste
// stehen zusätzlich als fest.<jahreszeit> in story.folgejahr.done.

const market = { placeId: 'lindhain', anchorId: 'market' };
function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

export default freeze({
  format: 2,
  id: 'folgejahr',
  name: 'Ein Jahr danach',
  requires: 'finale',
  world: { name: 'Ein Jahr danach', seed: 20261207, places: [], startItems: {}, abilities: [] },
  steps: [
    {
      id: 'jahr',
      title: 'Das Tal leuchtet',
      text: { both: 'Lindhain feiert euch. Sprecht mit den Leuten im Dorf: Manche haben noch etwas mit euch vor.' },
      memory: 'Lindhain feierte euch, und die Ersten kamen mit einer Bitte.',
      mark: market,
      when: { op: 'did', kind: 'village.talk' },
      next: 'geschichten',
    },
    {
      id: 'geschichten',
      title: 'Geschichten aus Lindhain',
      text: { both: 'Feiert die Feste und helft allen zwölf im Dorf. Wer noch fehlt, steht im Tagebuch unter Dorf.' },
      memory: 'Zwölf Geschichten, zwölf Bitten, und ihr wart bei jeder dabei.',
      mark: market,
      when: { op: 'count', collection: 'sideStory', has: 'reward', min: 12 },
      next: 'frei',
    },
    {
      id: 'frei',
      title: 'Ein volles Jahr',
      text: { both: 'Jede Geschichte in Lindhain ist erzählt. Die Feste kommen jedes Jahr wieder, und der Ballon wartet.' },
      memory: null,
      when: null,
      next: null,
    },
  ],
});
