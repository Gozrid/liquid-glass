// spiegelsee-nachricht.js — Glimmertal: Oles Nachricht (S12), nach spiegelsee/start. Format: technik.md 17.2.
//
// Beide halten Oles Zettel, seine Stimme liest vor. Der Blick geht den Steg entlang, hinab zu den Häusern unter Wasser und zurück zum
// geschlossenen Schütz. Ole selbst ist nicht da, er bleibt verborgen. Die Ankunft am See (S02) spielt davor und hat den Ort schon gezeigt.

const am = (x, y, z) => ['story-stein', [x, y, z]];                       // Anfang des Stegs, Boden auf y 20
const dorf = (x, y, z) => ['waechter', [x, y, z]];                         // Steg über dem Dorf: Wasserspiegel bei −2,1, Grund bei −5
const ZETTEL = am(0, 1.12, 0.62), GLOCKE = dorf(0, -4.9, -1.4);

export default {
  id: 'spiegelsee.nachricht', name: 'Oles Nachricht', place: 'spiegelsee', after: { chapter: 'spiegelsee', step: 'start' }, start: 'blende', end: 'blende', alone: true,
  cast: { ich: { at: am(-0.55, 0, 0), face: 180, gesture: 'carry' }, du: { at: am(0.55, 0, 0), face: 180, gesture: 'carry' }, ole: { at: am(0, 0, -6), hidden: true } },
  sky: { hour: 18.6 }, weather: 'sun', music: 'spiegelsee',
  props: { zettel: { kind: 'karte', mode: 'gerollt', at: ZETTEL, size: 0.72 }, glocke: { kind: 'glocke', at: GLOCKE, size: 1.5 } },
  beats: [
    // Beide rollen den Zettel auf
    { camera: { shot: 'fahrt', from: am(-3.4, 3.1, -4.2), to: am(-1.1, 2.3, -2.1), look: am(0, 1.1, 1.5), lookTo: ZETTEL, time: 3.6 }, props: { zettel: { mode: 'offen', start: 1.4 } }, sound: { name: 'story.step', start: 1.4, gain: 0.5 } },
    { say: 'ole', text: 'Ihr zwei, gestern lag meine Leine ganz still. Trotzdem hat es unter dem See geläutet.', camera: { shot: 'fest', at: am(0, 2.05, -1.5), look: am(0, 1.1, 0.8) } },
    // Den Steg entlang, hinaus übers Wasser
    { say: 'ole', text: 'Einmal, das wäre das Wasser gewesen. Es war aber dreimal, und immer unter dem Steg.',
      camera: { shot: 'fahrt', from: dorf(4.6, 1.8, -7), to: dorf(3.7, -0.4, -4.6), look: dorf(0.6, -1, 0), lookTo: dorf(0, -4, -1.4), time: 6 }, sound: { name: 'scene.deepbell', start: 2.4, gain: 0.5, at: GLOCKE }, particles: { kind: 'blasen', at: dorf(1.6, -2.2, -1.6), radius: 1, count: 18 } },
    // In der Tiefe: Mauern, Fische und eine Glocke, die niemand läutet
    { camera: { shot: 'fahrt', from: dorf(3.6, -2.7, -6), to: dorf(1.9, -3.3, -4.3), look: dorf(0, -4, 0), lookTo: dorf(0, -3.8, -1.4), time: 6, free: true }, music: 'still', sky: { hour: 21.4 },
      props: { glocke: { mode: 'laeuten' }, fische: { kind: 'fisch', at: dorf(0.4, -2.9, 0.4), count: 7, radius: 3.6, size: 0.7 } }, light: { at: dorf(0, -3.6, -2.2), radius: 8, strength: 1, time: 1.5 },
      sound: [{ name: 'scene.deepbell', start: 0.5 }, { name: 'scene.deepbell', start: 3, gain: 0.7 }], particles: { kind: 'blasen', at: dorf(0, -4.6, -1.4), radius: 1.8, count: 30 } },
    // Zurück am Ufer: das Schütz ist zu
    { say: 'ole', text: 'Mein Steg führt zum versunkenen Dorf. Nur das Schütz davor geht allein nicht auf. Euer Ole', music: 'spiegelsee', sky: { hour: 18.6 }, light: [], props: { glocke: null, fische: null },
      camera: { shot: 'fahrt', from: am(0, 2.4, 1.5), to: am(0, 2.1, 4), look: am(0, 0.9, 11), time: 5 } },
    { camera: { shot: 'alle', on: ['ich', 'du'], distance: 4 }, props: { zettel: null }, gesture: { ich: { kind: 'nod', start: 0.9 }, du: { kind: 'nod', start: 1.2 } }, face: { ich: { to: 'du', start: 0.2 }, du: { to: 'ich', start: 0.4 } }, time: 2.8 },
  ],
};
