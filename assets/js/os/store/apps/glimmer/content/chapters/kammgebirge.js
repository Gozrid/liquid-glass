// Herz aus Stein: Glimmererz, Förderwinde und der Steinwächter.
import { KAMMGEBIRGE_GATE, KAMMGEBIRGE_WHEELS } from '../places/kammgebirge.js';
import { visit, workOf, probe } from './besuch.js';

const mark = (anchorId) => ({ placeId: 'kammgebirge', anchorId });

function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

export default freeze({
  format: 2,
  id: 'kammgebirge',
  name: 'Herz aus Stein',
  requires: 'spiegelsee',
  world: { name: 'Herz aus Stein', seed: 20261203, places: [], startItems: { 'block.lantern': 4 }, abilities: [] },
  steps: [
    visit('auftakt', 'brannik', 'Das blasse Feuer',
      'In Branniks Schmiede ist das Feuer blass geworden. Fragt ihn in Lindhain, was ihm fehlt.', 'start',
      'Branniks Feuer war blass geworden, ihm fehlte Glimmererz.'),
    {
      id: 'start',
      title: 'Branniks Auftrag',
      text: { both: 'Brannik braucht Glimmererz aus der Tiefmine im Kammgebirge. Trefft euch davor am Story-Stein.' },
      memory: 'Ihr seid in die Tiefmine hinabgestiegen.',
      mark: mark('story-stein'),
      agree: 'start',
      when: null,
      next: 'erzader',
    },
    {
      id: 'erzader',
      title: 'Die glitzernde Ader',
      text: { both: 'Am Fuß der Treppe glitzert Glimmererz im Fels. Baut ein Stück ab und stimmt dann beide an der Ader zu.' },
      memory: 'Am Fuß der Treppe glitzerte die Ader.',
      mark: mark('erzader'),
      agree: 'step',
      use: { verb: 'Untersuchen', what: 'Erzader' },
      when: { op: 'hasItem', itemId: 'block.ore_glimmer', min: 1, who: 'any' },
      next: 'winde',
    },
    {
      id: 'winde',
      title: 'Winde und Gegengewicht',
      text: { both: 'Eine hält die Winde fest, solange die andere durchs Gatter geht und dahinter das Gegengewicht löst.' },
      memory: 'Eine hielt die Winde, die andere ging durchs Gatter.',
      mark: mark('winde'),
      partnerMark: mark('gegengewicht'),
      agree: 'hold',
      puzzle: {
        wheel: KAMMGEBIRGE_WHEELS,
        text: {
          self: 'Du hältst das Gatter offen. Bleib stehen, bis {P} dahinter das Gegengewicht löst.',
          other: '{P} hält das Gatter offen. Geh hindurch und löse dahinter das Gegengewicht.',
        },
      },
      use: { verb: 'Halten', what: 'Winde', partner: { verb: 'Lösen', what: 'Gegengewicht' } },
      when: null,
      then: [{ op: 'openPassage', blockId: 'block.log', offsets: KAMMGEBIRGE_GATE }],
      next: 'waechter',
    },
    {
      id: 'waechter',
      title: 'Der Steinwächter',
      text: { both: 'Ein schwerer Fels drückt auf das Herz des Wächters. Entscheidet gemeinsam über die Last.' },
      mark: mark('waechter'),
      agree: 'encounter',
      memory: 'Dem Steinwächter lag ein Fels auf dem Herzen. Ihr habt ihn davon befreit.',
      when: null,
      encounter: {
        id: 'steinwaechter', hits: 3, choices: ['belasten', 'entlasten', 'festhalten'], answer: 'entlasten',
        fight: 'Der Fels auf seinem Herzen macht ihn blind. Geht zur Seite, wenn er rollt, und schlagt den Stein von ihm los.',
      },
      next: 'gabe',
    },
    {
      id: 'gabe',
      title: 'Das Herz der Former',
      text: { both: 'Nehmt beide den Steinruf an, er hebt und senkt Gelände. Dazu liegt ein Stück Stoff bereit: für euren Ballon.' },
      memory: null,
      mark: mark('waechter'),
      agree: 'step',
      use: { verb: 'Annehmen', what: 'Steinruf' },
      when: null,
      then: [{ op: 'grant', abilityId: 'steinruf' }, { op: 'give', itemId: 'item.cloth', count: 1 }],
      next: 'probe',
    },
    probe('gift.stone', 'Eine Stufe mit Aussicht',
      'Hebt mit dem Steinruf am Hof eine Stufe, von der ihr abends ins Tal schauen könnt.'),
    {
      id: 'heimkehr',
      title: 'Ein Stück für die Esse',
      text: { both: 'Bringt Brannik ein Stück Glimmererz in die Schmiede und stimmt beide an der Esse zu.' },
      memory: 'In Branniks Esse brennt die Flamme wieder weiß.',
      mark: workOf('brannik'),
      agree: 'step',
      use: { verb: 'Geben', what: 'Glimmererz' },
      when: { op: 'hasItem', itemId: 'block.ore_glimmer', min: 1, who: 'any' },
      then: [{ op: 'spend', itemId: 'block.ore_glimmer', count: 1 }],
      next: 'frei',
    },
    {
      id: 'frei',
      title: 'Euer Weg zurück',
      text: { both: 'Das Licht im Berg ist frei. Nur über dem Moor steht noch Nebel, und jemand ruft darin.' },
      memory: null,
      when: null,
      next: null,
    },
  ],
});
