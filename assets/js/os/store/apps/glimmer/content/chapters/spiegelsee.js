// Was der See vergisst: Oles Spur, zwei Bedienstellen und die Wasserform.
import { SPIEGELSEE_DIALS, SPIEGELSEE_GATE_BLOCK, SPIEGELSEE_GATE_OFFSETS } from '../places/spiegelsee.js';
import { visit, probe } from './besuch.js';

const mark = (anchorId) => ({ placeId: 'spiegelsee', anchorId });

function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

export default freeze({
  format: 2,
  id: 'spiegelsee',
  name: 'Was der See vergisst',
  requires: 'altwald',
  world: { name: 'Was der See vergisst', seed: 20261203, places: [], startItems: {}, abilities: [] },
  steps: [
    visit('auftakt', 'ole', 'Glocken in der Nacht',
      'Ole hat nachts Glocken gehört. Sucht ihn an seinem Platz in Lindhain.', 'start',
      'Ole hatte unter dem See Glocken gehört.'),
    {
      id: 'start',
      title: 'Oles Nachricht',
      text: { both: 'Am Spiegelsee führt Oles Steg über das versunkene Dorf. Trefft euch dort am Story-Stein.' },
      memory: 'Sein Steg führte euch über ein versunkenes Dorf.',
      mark: mark('story-stein'),
      agree: 'start',
      when: null,
      next: 'schleuse',
    },
    {
      id: 'schleuse',
      title: 'Die Schleuse am Spiegelsee',
      text: { both: 'Jedes Rad bewegt den Pegel am anderen Ufer. Sagt euch an, wann das Licht an der Kerbe steht.' },
      memory: 'Jede drehte für die andere, bis beide Pegel stimmten.',
      mark: mark('schleuse-west'),
      partnerMark: mark('schleuse-ost'),
      agree: 'dials',
      puzzle: SPIEGELSEE_DIALS,
      use: { verb: 'Drehen', what: 'Schleusenrad' },
      when: null,
      then: [{ op: 'openPassage', blockId: SPIEGELSEE_GATE_BLOCK, offsets: SPIEGELSEE_GATE_OFFSETS }],
      next: 'waechter',
    },
    {
      id: 'waechter',
      title: 'Der Schleusenwächter',
      text: { both: 'Der Wächter fragt: „Wie schützt ihr das Dorf bei Hochwasser?“ Entscheidet gemeinsam.' },
      mark: mark('waechter'),
      agree: 'encounter',
      memory: 'Der Schleusenwächter wollte sehen, ob ihr das Dorf vor dem Wasser schützen könnt. Ihr konntet es.',
      when: null,
      encounter: {
        id: 'schleusenwaechter', hits: 3, choices: ['wasser-stauen', 'mauer-erhoehen', 'wasser-ableiten'], answer: 'wasser-ableiten',
        fight: 'Er hält euch für die Flut. Tretet zurück, wenn das Wasser steigt. Dann trifft ihn die, die er nicht ansieht.',
      },
      next: 'gabe',
    },
    {
      id: 'gabe',
      title: 'Wasserform',
      text: { both: 'Die Glocke klingt bis zum Ufer. Nehmt beide die Wasserform an. Mit ihr könnt ihr am Hof eine Quelle setzen.' },
      memory: null,
      mark: mark('waechter'),
      agree: 'step',
      use: { verb: 'Annehmen', what: 'Wasserform' },
      when: null,
      then: [{ op: 'grant', abilityId: 'wasserform' }],
      next: 'probe',
    },
    probe('gift.water', 'Wasser bis ans Beet',
      'Legt mit der Wasserform eine Quelle so nah ans Beet, dass ihr nie mehr zum Bach laufen müsst.'),
    visit('heimkehr', 'ole', 'Nachricht für Ole',
      'Sagt Ole, wer unter dem See geläutet hat. Er wartet in Lindhain.', 'frei',
      'Seitdem klingt die Glocke für Ole wie ein Gruß.'),
    {
      id: 'frei',
      title: 'Die Glocke unter dem See',
      text: { both: 'Das alte Dorf ruht wieder, und der See erinnert sich. Die Wurzel führt weiter, tief unter den Berg.' },
      memory: null,
      when: null,
      next: null,
    },
  ],
});
