// Über den Wolken: Mit dem geflickten Ballon zur Krone des Leuchtbaums. Eigentümer: Geschichte (G). Vertrag: technik.md 15.
//
// Reparaturbedarf des Ballons (Schritt ballon): zwei Stoff zusammen (Webstuhl am Hof aus Wolle oder bei Fabius im Dorf) und
// je drei Holzplanken. Der Stoff flickt die vier Risse der Hülle, die Planken schließen die drei Lücken im Korb.
// Fahrt: travel nennt beide Enden. Ab dem Abschluss von aufstieg fahren beide mit story.travel beliebig oft hin und zurück.
import { BALLOON_REPAIR, BASKET, CROWN_LEAVES, STORM_WALL_A, STORM_WALL_B } from '../places/himmelsinseln.js';
import { visit } from './besuch.js';

const mark = (anchorId) => ({ placeId: 'himmelsinseln', anchorId });

function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

export default freeze({
  format: 2,
  id: 'finale',
  name: 'Über den Wolken',
  requires: 'daemmermoor',
  world: { name: 'Über den Wolken', seed: 20261207, places: [], startItems: {}, abilities: [] },
  travel: {
    after: 'aufstieg',
    basket: { min: [...BASKET.min], max: [...BASKET.max] },
    ends: {
      tal: { placeId: 'himmelsinseln', anchorId: 'korb-tal', name: 'Ballonwiese am Hof' },
      himmelsinseln: { placeId: 'himmelsinseln', anchorId: 'korb-inseln', name: 'Himmelsinseln' },
    },
  },
  steps: [
    visit('auftakt', 'hedda', 'Heddas Überraschung',
      'Hedda will euch etwas auf der Wiese hinter dem Hof zeigen. Sprecht sie in Lindhain an.', 'start',
      'Hedda zeigte euch den Ballon auf der Wiese.'),
    {
      id: 'start',
      title: 'Der Ballon hinter dem Hof',
      text: { both: 'Euer Ballon wartet auf der Wiese hinter dem Hof. Trefft euch am Story-Stein daneben.' },
      memory: 'Vier Risse und ein kaputter Korb, aber er stand noch.',
      mark: mark('story-stein'),
      agree: 'start',
      when: null,
      next: 'ballon',
    },
    {
      id: 'ballon',
      title: 'Flicken für Hülle und Korb',
      text: { both: 'Hülle und Korb brauchen zwei Stoff und je drei Planken. Stoff hat Fabius am 3., 8. und 12. Tag, oder ihr webt ihn.' },
      memory: 'Mit Stoff und Planken wurde er wieder heil.',
      mark: mark('korb-tal'),
      agree: 'step',
      use: { verb: 'Flicken', what: 'Ballon' },
      when: { op: 'hasItem', itemId: 'item.cloth', min: 2, who: 'team' },
      then: [
        { op: 'spend', itemId: 'item.cloth', count: 2 },
        { op: 'swap', blockId: 'block.air', to: 'block.envelope', offsets: BALLOON_REPAIR.tears },
        { op: 'bridge', blockId: 'block.plank', offsets: BALLOON_REPAIR.gaps, costPerActor: 3 },
      ],
      next: 'aufstieg',
    },
    {
      id: 'aufstieg',
      title: 'Über die Wolken',
      text: { both: 'Steigt beide in den Korb. Wenn ihr zustimmt, trägt euch der Ballon hinauf zu den Himmelsinseln.' },
      memory: 'Ihr seid durch die Wolken gestiegen.',
      mark: mark('korb-tal'),
      agree: 'step',
      use: { verb: 'Aufsteigen', what: 'Himmelsinseln' },
      when: { op: 'bothAtMark', radius: 2 },
      then: [{ op: 'travel', mark: mark('korb-inseln') }],
      next: 'inseln',
    },
    {
      id: 'inseln',
      title: 'Zwei Windharfen',
      text: { both: 'Auf den Nebeninseln stehen Windharfen. Spielt beide zugleich, dann treibt der Wind die Sturmwand vom Steg.' },
      memory: 'Drei Akkorde auf zwei Harfen vertrieben den Sturm vom Steg.',
      mark: mark('harfe-nord'),
      partnerMark: mark('harfe-sued'),
      agree: 'stations',
      use: { verb: 'Spielen', what: 'Windharfe' },
      when: null,
      then: [{ op: 'openPassage', blockId: 'block.storm', offsets: STORM_WALL_A }],
      next: 'krone',
    },
    {
      id: 'krone',
      title: 'Der Sturmwächter',
      text: { both: 'Der letzte Wächter hält die Krone im Sturm. Entscheidet gemeinsam, was ihr tut, wenn der Wind kommt.' },
      mark: mark('waechter'),
      agree: 'encounter',
      memory: 'Der Sturmwächter ließ niemanden allein zur Krone. Ihr wart zu zweit.',
      when: null,
      encounter: {
        id: 'sturmwaechter', hits: 5, choices: ['zusammenstehen', 'vorauseilen', 'warten'], answer: 'zusammenstehen',
        fight: 'Er glaubt nicht, dass ihr zwei seid. Weicht den Böen aus. Zum Schluss müsst ihr ihn beide treffen.',
      },
      then: [{ op: 'openPassage', blockId: 'block.storm', offsets: STORM_WALL_B }],
      next: 'vereint',
    },
    {
      id: 'vereint',
      title: 'Ein Stein aus zwei Hälften',
      text: { both: 'Spannt den Glimmerfaden zum Herz der Krone und stimmt beide zu. Dann werden eure Steinhälften wieder eins.' },
      memory: 'Die Hälften wurden wieder ein Stein, und die Krone begann zu leuchten.',
      mark: mark('herz'),
      agree: 'step',
      use: { verb: 'Zusammenfügen', what: 'Herz der Krone' },
      when: { op: 'threadAtMark' },
      then: [{ op: 'swap', blockId: 'block.crown_dim', to: 'block.crown_glow', offsets: CROWN_LEAVES }],
      next: 'gabe',
    },
    {
      id: 'gabe',
      title: 'Freies Formen',
      text: { both: 'Die Krone leuchtet. Nehmt beide das Freie Formen an: Ihr könnt ganze Bauwerke kopieren, drehen und spiegeln.' },
      memory: null,
      mark: mark('herz'),
      agree: 'step',
      use: { verb: 'Annehmen', what: 'Freies Formen' },
      when: null,
      then: [{ op: 'grant', abilityId: 'freiform' }],
      next: 'abspann',
    },
    {
      id: 'abspann',
      title: 'Das Tal leuchtet',
      text: { both: 'Seht hinunter ins Tal. Das Licht läuft durch die Wurzeln nach Hause.' },
      memory: 'Das Licht lief durch die Wurzeln ins ganze Tal.',
      mark: mark('herz'),
      agree: 'step',
      use: { verb: 'Zusehen', what: 'Herz der Krone' },
      when: null,
      next: 'frei',
    },
    {
      id: 'frei',
      title: 'Über den Wolken zu Hause',
      text: { both: 'Das Tal leuchtet wieder. Euer Ballon fährt jederzeit zwischen der Wiese am Hof und den Himmelsinseln.' },
      memory: null,
      when: null,
      next: null,
    },
  ],
});
