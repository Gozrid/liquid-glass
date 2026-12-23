// probe.js — Probeszene (A8): benutzt jeden Baustein des Formats wenigstens einmal. Gehört zu den Prüfungen und wird nicht ausgeliefert.
//
// probe.alles   Altwald, nach dem Schrein: alle Einstellungen, Sprache, Klänge, Musik, Laufwege, Gesten, Blöcke, Entscheidung, Gegenstände
// probe.kurz    direkt danach: ohne Zustimmung, ohne Balken, einmal am Tag
// probe.gabe.*  Vorlage mit Werten, zwei Einsätze (nur für das Format, ihr Auslöser gilt in keiner Prüfwelt)

import { ALTWALD_BRIDGE_OFFSETS } from '../../../../assets/js/os/store/apps/glimmer/content/places/altwald.js';

const alles = {
  id: 'probe.alles', name: 'Probeszene', place: 'altwald', order: -10,
  after: { chapter: 'altwald', step: 'schrein' },
  cast: {
    wurzelwaechter: { at: 'waechter', face: 'ich', gesture: 'schlafen' },
    ich: { at: ['waechter', [2, 0, 1]] },
    du: { at: ['waechter', [2, 0, -1]] },
    jorin: { at: ['waechter', [2, 0, 7]], hidden: true },
  },
  sky: { hour: 17 }, weather: { kind: 'fog', strength: 0.4 }, music: 'altwald', start: 'blende', end: 'weich',
  blocks: { bruecke: { at: 'bruecke', cells: ALTWALD_BRIDGE_OFFSETS.map((c) => [...c]), show: 'block.air' } },
  props: { tafel: { kind: 'tafel', at: ['bruecke', [1, 0, 3]], yaw: 200 } },
  beats: [
    { camera: { shot: 'fahrt', from: ['bruecke', [-6, 9, 12]], via: [['bruecke', [-5, 7, 10]]], to: ['bruecke', [-4, 4, 7]], look: ['bruecke', [-3, 0, 0]], ease: 'sanft', time: 4 },
      title: { text: 'Altwald', sub: 'Probeszene' }, build: { bruecke: { time: 3, start: 0.5, order: 'liste', sound: 'block.set' } }, sound: 'story.step',
      props: { schwarm: { kind: 'vogel', at: ['bruecke', [6, 4, -8]], to: ['bruecke', [-10, 6, -4]], count: 7, time: 4 } } },
    { camera: { shot: 'fest', at: ['waechter', [4, 4, 6]], look: ['waechter', [0, 1.5, 0]], zoom: [1, 1.5], shake: { strength: 0.6, start: 0.6, time: 1.4 }, time: 3.4 },
      gesture: { wurzelwaechter: { kind: 'erwachen', start: 0.4 }, ich: { kind: 'startle', start: 0.8 }, du: { kind: 'startle', start: 1 } },
      sky: { hour: 19, time: 3 }, weather: { kind: 'fog', strength: 0.8, time: 3 }, music: 'still',
      particles: [{ kind: 'staub', at: 'wurzelwaechter', start: 0.5, time: 2, count: 24 }, { kind: 'splitter', at: ['wurzelwaechter', [0, 1.5, 0]], start: 0.8, time: 1.4 }],
      light: { at: ['wurzelwaechter', [0, 1.6, -0.5]], radius: 9, strength: 0.9, start: 0.5, time: 2 },
      sound: [{ name: 'scene.rock', start: 0.6, at: 'wurzelwaechter' }] },
    { say: 'wurzelwaechter', text: 'Wer weckt mich? {@ und &, ich|Ich} kenne euer Licht.', camera: { shot: 'nah', on: 'wurzelwaechter' }, gesture: { wurzelwaechter: 'sprechen' } },
    { camera: { shot: 'folgen', on: 'jorin', offset: [-3.5, 2, 1] }, show: { jorin: { at: ['waechter', [2, 0, 7]] } }, move: { jorin: { to: 'ich', speed: 3.2, face: 'wurzelwaechter' } },
      hold: { ich: 'block.lantern' }, music: 'ort' },
    { say: 'jorin', text: 'Leise. Er hat lange geschlafen, länger als jede Eiche hier.', camera: { shot: 'schulter', from: 'ich', on: 'jorin', blend: 0.6 } },
    { camera: { shot: 'alle', on: ['ich', 'du', 'jorin'] }, gesture: { ich: 'nod', du: 'no', jorin: 'kneel' }, face: { ich: 'du', du: 'ich' }, time: 2 },
    { camera: { shot: 'umkreisen', around: ['ich', 'du'], angle: 120, distance: 4.5, time: 5 }, gesture: { ich: 'lift', du: 'lift' },
      props: { stein: { kind: 'glimmstein', at: [['ich', 'du'], [0, 2.4, 0]], glow: 1.4, turn: 40, size: 0.7 } }, thread: { ich: 'wurzelwaechter', du: 'wurzelwaechter' }, beacon: 'schrein',
      particles: { kind: 'funken', at: [['ich', 'du'], [0, 1.6, 0]], radius: 1.4 } },
    { camera: [{ shot: 'fest', at: ['schrein', [5, 3, 7]], look: ['schrein', [0, 1, 0]], time: 1.6 }, { shot: 'fest', at: ['bruecke', [5, 4, 8]], look: ['bruecke', [-2, 1, 0]], time: 2, blend: 0.8 }],
      props: { stein: null, ballon: { kind: 'ballon', at: ['bruecke', [6, 12, -10]], to: ['bruecke', [-8, 4, -7]], mode: 'trudeln', time: 3.4, ease: 'an' }, strom: { kind: 'lichtstrom', at: ['schrein', [2, 0.2, 0]], via: [['schrein', [6, 0.2, 2]]], to: ['bruecke', [0, 0.2, 0]], time: 3.2 } },
      thread: { ich: null, du: null }, beacon: null, fade: { to: 'weiss', start: 3, time: 0.6 } },
    { say: 'ich', text: 'Was braucht dein Holz?', camera: { shot: 'schulter', from: 'wurzelwaechter', on: 'ich', side: 'links' }, gesture: { jorin: null }, hide: ['jorin'] },
    { when: { peaceful: true }, say: 'wurzelwaechter', text: 'Sagt mir: Was hilft einer Wurzel, die gerissen ist?', camera: { shot: 'nah', on: 'wurzelwaechter', side: 'links' },
      choice: { chapter: 'altwald', step: 'waechter', options: { verbinden: 'Wieder verbinden', trennen: 'Ganz trennen' }, wrong: { trennen: 'Dann stirbt sie. Denkt noch einmal nach.' } } },
    { camera: { shot: 'alle', on: ['ich', 'du', 'wurzelwaechter'], side: 'links' }, gesture: { wurzelwaechter: 'beruhigen', ich: 'hug', du: 'hug' },
      particles: { kind: 'blueten', at: [['ich', 'du'], [0, 0, 0]], radius: 4 }, props: { ballon: null, strom: null }, weather: { kind: 'sun' }, sky: null, time: 3 },
    { text: 'Der Wald atmet auf.', camera: { shot: 'fahrt', from: ['waechter', [1, 3, 5]], to: ['waechter', [1, 6, 9]], look: ['waechter', [0, 1.5, 0]], time: 3 }, sound: { name: 'story.solve', gain: 0.8 } },
  ],
};

const kurz = {
  id: 'probe.kurz', name: 'Kurzer Gruß', place: 'altwald', after: { scene: 'probe.alles' }, order: -10, agree: false, bars: false, repeat: 'tag',
  cast: { ich: {}, du: {} },
  beats: [
    { camera: { shot: 'umkreisen', around: ['ich', 'du'], angle: 90, distance: 4, time: 2 }, gesture: { ich: 'wave', du: 'wave' } },
    { text: 'Weiter geht es.', time: 0.5 },
  ],
};

const gabe = {
  name: 'Gabe: $gabe', place: '$ort', cast: { ich: { at: 'story-stein' }, du: { at: ['story-stein', [1, 0, 0]] } }, values: { farbe: [255, 214, 120] },
  after: { chapter: '$ort', step: 'gabe' },
  beats: [
    { camera: { shot: 'umkreisen', around: ['ich', 'du'], angle: 160, time: 4 }, gesture: { ich: 'lift', du: 'lift' }, title: '$gabe', particles: { kind: 'funken', at: ['ich', 'du'], color: '$farbe' } },
  ],
  instances: [
    { id: 'probe.gabe.formstab', values: { gabe: 'Formstab', ort: 'altwald' } },
    { id: 'probe.gabe.wasserform', values: { gabe: 'Wasserform', ort: 'spiegelsee', farbe: [120, 200, 255] } },
  ],
};

/** Weit weg vom Auslöser: beide stehen im Altwald, die Szene spielt in Lindhain. Prüft Blende, Versetzen, Vorabladen, Abbruch und Rückkehr. */
const fern = {
  id: 'probe.fern', name: 'Weit weg', place: 'lindhain', after: { region: 'spiegelsee' },
  cast: { ich: { at: 'market' }, du: { at: ['market', [1, 0, 1]] }, hedda: { at: ['market', [0, 0, 3]], face: 'ich' } },
  beats: [
    { title: { text: 'Lindhain', sub: 'Marktplatz' }, camera: { shot: 'fahrt', from: ['market', [9, 7, 11]], to: ['market', [5, 4, 7]], look: 'market', time: 3 } },
    { say: 'hedda', text: 'Da seid ihr ja. {@ und &, setzt euch|Setzt euch} einen Moment.', camera: { shot: 'nah', on: 'hedda' }, gesture: { hedda: 'wave' } },
    { say: 'hedda', text: 'Der Markt gehört euch, solange die Sonne scheint.', camera: { shot: 'schulter', from: 'ich', on: 'hedda' } },
    { camera: { shot: 'umkreisen', around: ['ich', 'du'], angle: 60, distance: 4.5, time: 3 }, gesture: { ich: 'dance', du: 'dance' } },
  ],
};
/** Fehlerhaft: Dieser Anker fehlt in jeder Welt. Die Szene muss sich selbst beenden. */
export const FEHLER = Object.freeze({ id: 'probe.fehler', name: 'Fehlerhaft', place: 'altwald', after: { scene: 'probe.nie' }, cast: { ich: { at: 'gibt-es-nicht' }, du: {} }, beats: [{ camera: { shot: 'nah', on: 'ich' } }] });

export default alles;
export const PROBE = Object.freeze([alles, kurz, fern]);
export const VORLAGE = gabe;
