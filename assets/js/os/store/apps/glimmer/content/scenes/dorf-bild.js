// dorf-bild.js — Glimmertal: Ein Bild von euch (S75), Abschluss der vier Vorhaben des Dorfs (G25). Format: technik.md 17.2.
//
// Der Abend, nachdem das Gemälde aufgehängt wurde. Alle zwölf sind im Pavillon, unter dem Lampion ist Platz für zwei. Dann der Blick hinüber zum
// Rathaus: Über der Tür hängen die beiden, in den Farben, die sie gerade tragen (Gegenstand portraet aus content/people/builds.js). Die Szene
// spielt auch vor dem Finale und sagt deshalb nichts über die Geschichte. Kein Wetter und keine Jahreszeit sind festgelegt außer trocken.

const at = (x, y, z) => ['market', [x, y, z]];
const tuer = (x, y, z) => ['door.hedda', [x, y, z]];
const MITTE = at(0, 1.2, 6.4);
// Die beiden unter dem Lampion, die zwölf im Halbkreis um sie, nach Norden offen
const PLATZ = {
  hedda: [-1.15, 5.9], pim: [1.15, 5.8], gerda: [1.15, 7.3], lotte: [-1.15, 7.4], mira: [0.1, 8.2],
  ole: [-3.1, 5.3], brannik: [-3.2, 6.5], jorin: [-3.1, 7.8], rosweth: [3.2, 6.2], anselm: [3.2, 7.7], selma: [2.9, 4], fabius: [-2, 2.9],
};
const alle = (fn) => Object.fromEntries(Object.keys(PLATZ).map((id, i) => [id, fn(i)]));

export default {
  id: 'dorf.bild', name: 'Ein Bild von euch', place: 'lindhain', after: { build: 'bild' }, start: 'blende', end: 'blende', alone: true,
  cast: {
    ich: { at: at(-0.5, 0, 3.2), face: MITTE }, du: { at: at(0.5, 0, 3.2), face: MITTE },
    ...Object.fromEntries(Object.entries(PLATZ).map(([id, [x, z]]) => [id, { at: at(x, 0, z), face: at(0, 0, 4.6) }])),
  },
  sky: { hour: 20.5 }, weather: 'sun', music: 'lindhain',
  beats: [
    // Ankommen: Der Pavillon leuchtet, und alle sind schon da
    { camera: { shot: 'fahrt', from: at(1.2, 3.4, -3.4), to: at(0.5, 2.5, -1), look: at(0, 1.5, 6.6), time: 5.5 }, title: { text: 'Der Pavillon', sub: 'Platz für vierzehn', start: 0.8, time: 3.8 },
      move: { ich: { to: at(-0.5, 0, 6.1), start: 1.4, speed: 1.1, face: 0 }, du: { to: at(0.5, 0, 6.1), start: 1.6, speed: 1.1, face: 0 } } },
    { say: 'pim', text: 'Dreimal! Ich habe dreimal die Hand gehoben. Beim dritten Mal hat bloß keiner hingesehen.', camera: { shot: 'fest', at: at(0.3, 1.6, 3.4), look: ['pim', [0, 1, 0]] }, gesture: { pim: { kind: 'lift', start: 0.4, time: 1.6 } } },
    // Hinüber zur Rathaustür
    { camera: { shot: 'fahrt', from: tuer(1.6, 2.4, -7.2), to: tuer(0.3, 4.1, -4.1), look: tuer(0, 4.1, -1), lookTo: tuer(0, 4.5, -1), time: 5.5 }, light: { at: tuer(0, 4.6, -2.4), radius: 7, strength: 0.9, time: 1 }, sound: { name: 'gift.light', start: 1.6, gain: 0.7 }, particles: { kind: 'funken', at: tuer(0, 4.4, -1.8), radius: 0.9, count: 14, size: 0.6, start: 1.4 } },
    { say: 'hedda', text: 'Jetzt hängt ihr über der Tür. So seid ihr schon da, wenn ihr noch unterwegs seid.', camera: { shot: 'fest', at: at(0.5, 1.75, 3.5), look: ['hedda', [0.25, 1.35, 0]] } },
    // Zueinander, und alle winken
    { camera: { shot: 'fahrt', from: at(0, 1.9, 2.2), to: at(0, 2.6, -1.6), look: at(0, 1.3, 6.4), lookTo: at(0, 1.9, 6.6), time: 6 }, face: { ich: { to: 'du', start: 0.6 }, du: { to: 'ich', start: 0.8 } },
      gesture: { ...alle((i) => ({ kind: i % 3 ? 'wave' : 'clap', start: 1.6 + i * 0.12 })), ich: { kind: 'nod', start: 1.6 }, du: { kind: 'nod', start: 2 } }, sound: { name: 'gesture', start: 1.7 }, particles: { kind: 'funken', at: at(0, 2.4, 6.6), radius: 2, count: 30 } },
  ],
};
