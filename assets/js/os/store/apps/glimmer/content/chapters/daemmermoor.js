// Nebel über dem Moor: ein Irrlicht folgt beiden Fäden bis zum Tor, dahinter findet die verlorene Wächterin heim.
import { DAEMMERMOOR_GATE_OFFSETS, DAEMMERMOOR_WISP } from '../places/daemmermoor.js';
import { visit, probe } from './besuch.js';

const mark = (anchorId) => ({ placeId: 'daemmermoor', anchorId });
function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

export default freeze({
  format: 2,
  id: 'daemmermoor',
  name: 'Nebel über dem Moor',
  requires: 'kammgebirge',
  world: { name: 'Nebel über dem Moor', seed: 20261203, places: [], startItems: {}, abilities: [] },
  steps: [
    visit('auftakt', 'mira', 'Ein Name in den Steinen',
      'Mira hat in den alten Steinen einen Namen gefunden. Fragt sie in Lindhain.', 'start',
      'Mira fand den Namen einer Wächterin, die in den Nebel ging.'),
    {
      id: 'start',
      title: 'Rufe im Nebel',
      text: { both: 'Im Dämmermoor ruft jemand durch den Nebel. Trefft euch am Story-Stein und folgt den Bohlen.' },
      memory: 'Im Moor rief eine Stimme nach dem Baum.',
      mark: mark('story-stein'),
      agree: 'start',
      when: null,
      next: 'moorlichter',
    },
    {
      id: 'moorlichter',
      title: 'Das Irrlicht im Dämmermoor',
      text: { both: 'Ein Irrlicht schwebt über dem Moor, aber immer nur eine von euch sieht es. Haltet beide Fäden darauf, dann folgt es.' },
      memory: 'Mit beiden Fäden habt ihr ein Irrlicht bis zum Tor geführt.',
      mark: mark('moorlicht-west'),
      partnerMark: mark('moorlicht-ost'),
      agree: 'guide',
      puzzle: {
        stations: DAEMMERMOOR_WISP,
        text: {
          self: 'Nur du siehst das Irrlicht. Sag, wo es schwebt. Es folgt, sobald beide Fäden darauf leuchten.',
          other: '{P} sieht das Irrlicht. Fragt euch, wo es ist, und haltet beide Fäden darauf.',
        },
      },
      when: null,
      then: [{ op: 'openPassage', blockId: 'block.fence', offsets: DAEMMERMOOR_GATE_OFFSETS }],
      next: 'waechterin',
    },
    {
      id: 'waechterin',
      title: 'Die verlorene Wächterin',
      text: { both: 'Die Former-Wächterin irrt im Schatten und findet nicht heraus. Entscheidet gemeinsam, was ihr hilft.' },
      mark: mark('waechterin'),
      agree: 'encounter',
      memory: 'Die Wächterin fand heim. Die Schatten waren nur mit ihr verirrt.',
      when: null,
      encounter: {
        id: 'moorwaechterin', hits: 4, choices: ['verbergen', 'rufen', 'heimleuchten'], answer: 'heimleuchten',
        fight: 'Der Schatten hält sie fest. Bleibt nicht stehen, wo Irrlichter tanzen. Löst den Schatten, wenn ihr Licht aufscheint.',
      },
      next: 'gabe',
    },
    {
      id: 'gabe',
      title: 'Die Lichtsaat',
      text: { both: 'Die Wächterin findet heim. Nehmt beide die Lichtsaat an. Ihr Licht hält Schatten fern und hilft Pflanzen zu wachsen.' },
      memory: null,
      mark: mark('waechterin'),
      agree: 'step',
      use: { verb: 'Annehmen', what: 'Lichtsaat' },
      when: null,
      then: [{ op: 'grant', abilityId: 'lichtsaat' }],
      next: 'probe',
    },
    probe('gift.light', 'Ein Licht für den Heimweg',
      'Pflanzt eine Lichtsaat dorthin, wo ihr nachts nach Hause kommt.', 'nacht'),
    {
      id: 'nacht',
      title: 'Über Nacht',
      text: { both: 'Die Lichtsaat braucht eine Nacht. Schlaft euch aus und seht am Morgen nach ihr.' },
      memory: null,
      mark: { placeId: 'weidenhang', anchorId: 'bed.1' },
      when: { op: 'newDay' },
      next: 'heimkehr',
    },
    visit('heimkehr', 'mira', 'Ein Satz für Mira',
      'Erzählt Mira in Lindhain, was aus der Wächterin geworden ist.', 'frei',
      'Mira hat in ihrer Abschrift einen Satz ergänzt: Sie kam zurück.'),
    {
      id: 'frei',
      title: 'Licht über dem Torf',
      text: { both: 'Die Wächterin hat heimgefunden. Euer Stein gehört in die Krone des Leuchtbaums, hoch über den Wolken.' },
      memory: null,
      when: null,
      next: null,
    },
  ],
});
