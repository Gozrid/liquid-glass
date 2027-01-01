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
      text: { both: 'Euer Ballon ist bei Weidenhang abgestürzt. Trefft euch am Landeplatz und seht nach, was noch heil ist.' },
      memory: 'Euer Ballon stürzte bei Weidenhang ab. Hedda erzählte vom Leuchtbaum, dessen Licht seit Jahren schwächer wird.',
      mark: { placeId: 'weidenhang', anchorId: 'spawn.1' },
      agree: 'start',
      use: { verb: 'Umsehen', what: 'Landeplatz' },
      when: null,
      next: 'saat',
    },
    {
      id: 'saat',
      title: 'Die ersten Möhren',
      text: { both: 'Hedda überlässt euch den alten Hof. Sät eure ersten Möhren auf dem Beet am Haus.' },
      memory: 'Hedda überließ euch den alten Hof, und ihr habt die ersten Möhren gesät.',
      mark: { placeId: 'weidenhang', anchorId: 'path.start' },
      when: { op: 'did', kind: 'farm.sow' },
      next: 'ankunft',
    },
    {
      id: 'ankunft',
      title: 'Ein Hof für euch beide',
      text: { both: 'Geht nach Lindhain und helft Hedda bei ihrem Auftrag. Trefft euch danach auf dem Marktplatz.' },
      memory: 'In Lindhain habt ihr Hedda geholfen. Mira erzählte von den Formern, die das Tal gebaut haben.',
      mark: { placeId: 'lindhain', anchorId: 'market' },
      agree: 'step',
      use: { verb: 'Bereit melden', what: 'Marktplatz' },
      when: { op: 'questDone', personId: 'hedda' },
      next: 'glimmerfaden',
    },
    {
      id: 'glimmerfaden',
      title: 'Zwei Hälften im Dunkeln',
      text: { both: 'Euer Glimmstein flackert, seit ihr gelandet seid. Trefft euch am Hofweg, sobald es dunkel wird (ab 18 Uhr).' },
      memory: 'In der ersten Nacht zerbrach der Glimmstein. Zwischen seinen Hälften spannte sich ein Faden aus Licht.',
      mark: { placeId: 'weidenhang', anchorId: 'path.start' },
      agree: 'step',
      use: { verb: 'Hälften halten', what: 'Hofweg' },
      when: { op: 'evening' },
      then: [{ op: 'grant', abilityId: 'thread' }],
      next: 'frei',
    },
    {
      id: 'frei',
      title: 'Das Dorf hat euch aufgenommen',
      text: { both: 'Weidenhang ist euer Zuhause, und zwischen euch spannt sich ein Licht. Aber im Altwald ist es still geworden.' },
      memory: null,
      when: null,
      next: null,
    },
  ],
});
