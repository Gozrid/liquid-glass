// Bruchlandung: gemeinsamer Auftakt auf Weidenhang und in Lindhain.
function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

export default freeze({
  format: 2,
  id: 'prolog',
  name: 'Bruchlandung',
  world: { name: 'Bruchlandung', seed: 20261203, places: [], startItems: {}, abilities: [] },
  steps: [
    {
      id: 'bruchlandung',
      title: 'Eine ungeplante Landung',
      text: { both: 'Euer Ballon ist bei Weidenhang abgestürzt. Trefft euch am Landeplatz. Hedda bietet euch den alten Hof an.' },
      mark: { placeId: 'weidenhang', anchorId: 'spawn.1' },
      agree: 'start',
      use: { verb: 'Umsehen', what: 'Landeplatz' },
      when: null,
      next: 'glimmerfaden',
    },
    {
      id: 'glimmerfaden',
      title: 'Zwei Hälften im Dunkeln',
      text: { both: 'In der ersten Nacht zerspringt der Glimmstein. Haltet die Hälften zusammen: Ein heller Faden verbindet euch.' },
      mark: { placeId: 'weidenhang', anchorId: 'path.start' },
      agree: 'step',
      use: { verb: 'Hälften halten', what: 'Hofweg' },
      when: null,
      then: [{ op: 'grant', abilityId: 'thread' }],
      next: 'ankunft',
    },
    {
      id: 'ankunft',
      title: 'Ein Hof für euch beide',
      text: { both: 'Baut auf eurem ersten Beet an und helft Hedda bei ihrem Auftrag. Trefft euch dann am Marktplatz in Lindhain.' },
      mark: { placeId: 'lindhain', anchorId: 'market' },
      agree: 'step',
      use: { verb: 'Bereit melden', what: 'Marktplatz' },
      when: { op: 'questDone', personId: 'hedda' },
      next: 'frei',
    },
    {
      id: 'frei',
      title: 'Das Dorf hat euch aufgenommen',
      text: { both: 'Weidenhang ist euer Zuhause, und zwischen euch spannt sich ein Licht. Aber im Altwald ist es still geworden.' },
      when: null,
      next: null,
    },
  ],
});
