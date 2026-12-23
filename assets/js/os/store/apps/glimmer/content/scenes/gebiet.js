// gebiet.js — Glimmertal: Neues Gebiet betreten (S02). Eine Vorlage, fünf Einsätze: ein kurzer Schwenk mit Ortsnamen, einmal je Welt.
// Format: technik.md 17.2, Anschluss an die Kapitelszenen: szene-schreiben.md.
//
// Beide sehen den Schwenk dort, wo sie gerade stehen: Ohne Platz in cast versetzt das Spiel niemanden. Er endet von selbst.

export default {
  name: 'Ankunft: $gebiet', place: '$ort', after: { region: '$ort' }, order: -1, agree: false, start: 'blende', end: 'blende',
  cast: { ich: {}, du: {} }, music: '$ort',
  beats: [
    { camera: { shot: 'fahrt', from: '$von', to: '$bis', look: '$blick', lookTo: '$ziel', time: 6, ease: 'aus', free: true }, title: { text: '$gebiet', sub: '$kapitel', low: true, start: 0.7, time: 4.6 }, sound: { name: 'story.step', start: 0.6, gain: 0.7 } },
  ],
  instances: [
    // den Weg entlang über die Brücke bis zum Schrein
    { id: 'altwald.ankunft', values: { ort: 'altwald', gebiet: 'Altwald', kapitel: 'Das flüsternde Holz', von: ['eingang', [11, 10, 0]], bis: ['eingang', [2, 5, 0]], blick: ['bruecke', [0, 1, 0]], ziel: ['schrein', [0, 1.5, 0]] } },
    // quer am Ufer vorbei, Steg und Schleuse drehen sich mit
    { id: 'spiegelsee.ankunft', values: { ort: 'spiegelsee', gebiet: 'Spiegelsee', kapitel: 'Was der See vergisst', von: ['eingang', [-12, 11, -6]], bis: ['eingang', [9, 7, -5]], blick: ['eingang', [0, 1, 18]], ziel: ['eingang', [0, 1, 20]] } },
    // vom ganzen Berg hinunter zum Stolleneingang
    { id: 'kammgebirge.ankunft', values: { ort: 'kammgebirge', gebiet: 'Kammgebirge', kapitel: 'Herz aus Stein', von: ['eingang', [-17, 16, 5]], bis: ['eingang', [-8, 6, -8]], blick: ['eingang', [10, 8, 9]], ziel: ['eingang', [6, 4, 3]] } },
    // im Nebel über den Bohlenweg zum Tor
    { id: 'daemmermoor.ankunft', weather: { kind: 'fog', strength: 0.8 }, values: { ort: 'daemmermoor', gebiet: 'Dämmermoor', kapitel: 'Nebel über dem Moor', von: ['eingang', [-22, 12, -8]], bis: ['eingang', [-10, 6, -5]], blick: ['eingang', [-7, 0, 12]], ziel: ['eingang', [-7, 1, 14]] } },
    // Der Gebietskasten der Inseln reicht bis zur Ballonwiese im Tal. Deshalb zählt hier die Ankunft mit dem Ballon, nach der Fahrt (S20, order 0).
    { id: 'himmelsinseln.ankunft', after: { chapter: 'finale', step: 'aufstieg' }, order: 1, values: { ort: 'himmelsinseln', gebiet: 'Himmelsinseln', kapitel: 'Über den Wolken', von: ['korb-inseln', [-13, 4, 14]], bis: ['korb-inseln', [3, 8, 8]], blick: ['korb-inseln', [19, 3, -2]], ziel: ['korb-inseln', [30, 8, -10]] } },
  ],
};
