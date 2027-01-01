// Das flüsternde Holz: gemeinsame Kapitelstationen und Gabe für den Altwald.
import { ALTWALD_BRIDGE_OFFSETS } from '../places/altwald.js';
import { visit, probe } from './besuch.js';

const mark = (anchorId) => ({ placeId: 'altwald', anchorId });

function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

export default freeze({
  format: 2,
  id: 'altwald',
  name: 'Das flüsternde Holz',
  requires: 'prolog',
  world: { name: 'Das flüsternde Holz', seed: 20261203, places: [], startItems: { 'block.plank': 48 }, abilities: [] },
  steps: [
    visit('auftakt', 'jorin', 'Jorin ohne sein Lied',
      'Jorin ist heute ohne sein Lied unterwegs. Fragt ihn an seiner Werkbank in Lindhain.', 'start',
      'Jorin vermisste die Vögel im Altwald.'),
    {
      id: 'start',
      title: 'Stille am Waldrand',
      text: { both: 'Aus dem Altwald ist kein Vogelruf mehr zu hören. Trefft euch am Story-Stein und folgt der Spur.' },
      memory: 'Ihr seid der Stille in den Wald gefolgt.',
      mark: mark('story-stein'),
      agree: 'start',
      when: null,
      next: 'bruecke',
    },
    {
      id: 'bruecke',
      title: 'Die gebrochene Brücke',
      text: { both: 'Vor euch klafft die Schlucht. Bringt je fünf Planken zur alten Brücke und stimmt gemeinsam der Reparatur zu.' },
      memory: 'Mit zehn Planken wurde die alte Brücke wieder begehbar.',
      mark: mark('bruecke'),
      agree: 'step',
      use: { verb: 'Reparieren', what: 'Alte Brücke' },
      when: { op: 'hasItem', itemId: 'block.plank', min: 5, who: 'both' },
      then: [{ op: 'bridge', blockId: 'block.plank', offsets: ALTWALD_BRIDGE_OFFSETS, costPerActor: 5 }],
      next: 'schrein',
    },
    {
      id: 'schrein',
      title: 'Der Schrein der Former',
      text: {
        both: 'Richtet den Glimmerfaden auf den Boden am Tor. Während eine den Faden hält, stimmt ihr beide am Schrein zu.',
        light: 'Halte den Glimmerfaden auf den Boden am Tor, bis ihr beide am Schrein zugestimmt habt.',
        fetch: 'Der Glimmerfaden muss den Boden am Tor erhellen. Stimmt beide am Schrein zu, solange das Licht dort leuchtet.',
      },
      memory: 'Eine hielt den Faden, und der Schrein der Former öffnete sich.',
      mark: mark('schrein'),
      agree: 'step',
      use: { verb: 'Öffnen', what: 'Schrein' },
      when: { op: 'threadAtMark' },
      next: 'waechter',
    },
    {
      id: 'waechter',
      title: 'Der Wurzelwächter',
      text: { both: 'Licht fließt durch verwachsene Wurzeln und erlischt an einem Riss. Entscheidet gemeinsam, was ihm hilft.' },
      mark: mark('waechter'),
      agree: 'encounter',
      memory: 'Der Wurzelwächter erkannte euch nicht. Als das Licht wieder floss, wurde er ruhig.',
      when: null,
      encounter: {
        id: 'wurzelwaechter', hits: 3, choices: ['trennen', 'verbinden', 'begiessen'], answer: 'verbinden',
        fight: 'Er erkennt euch nicht und schlägt um sich. Wen er ansieht, die weicht aus. Die andere trifft das Licht in seiner Brust.',
      },
      next: 'gabe',
    },
    {
      id: 'gabe',
      title: 'Die Gabe der Former',
      text: { both: 'Der Wächter beruhigt sich. Nehmt beide den Formstab an. Damit könnt ihr Blöcke in Linien und Flächen setzen.' },
      memory: null,
      mark: mark('waechter'),
      agree: 'step',
      use: { verb: 'Annehmen', what: 'Formstab' },
      when: null,
      then: [{ op: 'grant', abilityId: 'formstab' }],
      next: 'probe',
    },
    probe('form.place', 'Ein Boden für zwei Stühle',
      'Zieht am Hof mit dem Formstab einen Boden, auf dem zwei Stühle Platz haben.'),
    visit('heimkehr', 'jorin', 'Gute Nachricht für Jorin',
      'Erzählt Jorin, dass die Vögel zurück sind. Er arbeitet in Lindhain.', 'frei',
      'Am nächsten Morgen weckte Jorin eine Amsel.'),
    {
      id: 'frei',
      title: 'Vogelrufe über der Lichtung',
      text: { both: 'Die Vögel sind zurück. Der Wächter sagt, die Wurzeln führen zum Baum. Eine verschwindet unter dem See.' },
      memory: null,
      when: null,
      next: null,
    },
  ],
});
