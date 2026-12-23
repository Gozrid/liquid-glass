// gabe.js — Glimmertal: Gabe erhalten (S01). Eine Vorlage, fünf Einsätze, je einer nach dem Schritt `gabe`. Format: technik.md 17.2,
// Anschluss an die Szenen davor und danach: szene-schreiben.md.
//
// Die Gabe löst sich von ihrer Quelle (Wächter, im Finale das Herz der Krone), schwebt zu den beiden, und sie halten sie gemeinsam hoch.
// Je Einsatz fest: Plätze, Blickrichtung `front` (dorthin schauen beide, dort steht die Kamera), Bogen und Farbe.

export default {
  name: 'Gabe: $gabe', place: '$ort', after: { chapter: '$ort', step: 'gabe' }, values: { weit: 4, hoch: 2.85 },
  cast: { ich: { at: '$ich', face: '$quelle' }, du: { at: '$du', face: '$quelle' }, $waechter: { at: '$platz', face: '$front', gesture: 'beruhigen' } },
  music: 'still',
  beats: [
    // Die Gabe löst sich und kommt herüber
    { camera: { shot: 'fahrt', from: '$vonAuge', to: '$bisAuge', look: '$quelle', lookTo: [['ich', 'du'], [0, 1.9, 0]], time: 3 },
      props: { gabe: { kind: 'gabe', mode: '$art', at: '$quelle', to: [['ich', 'du'], [0, '$hoch', 0]], start: 0.7, time: 2.1, size: 0.85, turn: 40 } },
      particles: { kind: 'funken', at: '$quelle', radius: 0.7, count: 26, color: '$farbe', time: 1.6 },
      light: { at: '$quelle', radius: 7, strength: 0.8, time: 0.6 }, sound: { name: '$klang', start: 0.5 } },
    // Beide halten sie hoch, die Kamera umkreist sie, der Name erscheint
    { camera: { shot: 'umkreisen', around: ['ich', 'du'], von: '$von', angle: '$bogen', distance: '$weit', height: 2, look: [['ich', 'du'], [0, 1.7, 0]], time: 6.5 },
      show: { ich: { face: '$front' }, du: { face: '$front' } }, gesture: { ich: { kind: 'lift', start: 0.15 }, du: { kind: 'lift', start: 0.25 } }, music: '$ort',
      title: { text: '$gabe', sub: '$sagt', low: true, start: 0.9, time: 5.2 },
      particles: { kind: 'funken', at: [['ich', 'du'], [0, 1.5, 0]], radius: 1.5, count: 40, color: '$farbe' },
      light: { at: [['ich', 'du'], [0, 2.9, 0]], radius: 8, strength: 0.9, time: 0.8 }, sound: { name: 'story.gift', start: 0.4 } },
    // Ein Blick zueinander
    { camera: { shot: 'umkreisen', around: ['ich', 'du'], von: '$nach', angle: '$nochmal', distance: 3, height: 1.7, look: [['ich', 'du'], [0, 1.35, 0]], blend: 1, time: 2.8 }, gesture: { ich: { kind: 'nod', start: 0.5 }, du: { kind: 'nod', start: 0.8 } }, face: { ich: 'du', du: 'ich' },
      props: { gabe: { to: [['ich', 'du'], [0, 0.95, 0]], time: 1.4 } }, particles: { kind: 'funken', at: [['ich', 'du'], [0, 1.2, 0]], radius: 1.2, count: 24, color: '$farbe' } },
  ],
  instances: [
    { id: 'altwald.gabe', values: { ort: 'altwald', art: 'formstab', gabe: 'Formstab', sagt: 'Setzt Blöcke in Linien und Flächen', klang: 'gift.form', farbe: [196, 240, 150], waechter: 'wurzelwaechter', platz: 'waechter', quelle: ['waechter', [0, 1.3, -0.6]],
      ich: ['waechter', [-0.6, 0, -2.6]], du: ['waechter', [0.6, 0, -2.6]], front: 0, vonAuge: ['waechter', [1.1, 2.7, -6.2]], bisAuge: ['waechter', [0, 2.4, -6]], von: -30, bogen: 62, nach: 122, nochmal: -24 } },
    { id: 'spiegelsee.gabe', values: { ort: 'spiegelsee', art: 'wasserform', gabe: 'Wasserform', sagt: 'Setzt eine Quelle oder hält sie an', klang: 'gift.water', farbe: [150, 220, 255], waechter: 'schleusenwaechter', platz: 'waechter', quelle: ['waechter', [0, 1.3, -0.6]],
      ich: ['waechter', [-0.6, 0, -2.4]], du: ['waechter', [0.6, 0, -2.4]], front: 0, weit: 3.6, vonAuge: ['waechter', [1.3, 2.8, -6.6]], bisAuge: ['waechter', [0, 2.4, -6.2]], von: -34, bogen: 68, nach: 124, nochmal: -26 } },
    { id: 'kammgebirge.gabe', values: { ort: 'kammgebirge', art: 'steinruf', gabe: 'Steinruf', sagt: 'Hebt und senkt das Gelände', klang: 'gift.stone', farbe: [150, 255, 236], waechter: 'steinwaechter', platz: ['waechter', [3.8, 0, 0]], quelle: ['waechter', [3.2, 1.3, 0]],
      ich: ['waechter', [1, 0, 0.6]], du: ['waechter', [1, 0, -0.6]], front: 90, vonAuge: ['waechter', [-3, 2.7, -1]], bisAuge: ['waechter', [-2.8, 2.4, 0]], von: -20, bogen: 26, nach: 106, nochmal: -18 } },
    { id: 'daemmermoor.gabe', values: { ort: 'daemmermoor', art: 'lichtsaat', gabe: 'Lichtsaat', sagt: 'Hält Schatten fern, hilft beim Wachsen', klang: 'gift.light', farbe: [255, 240, 150], waechter: 'moorwaechterin', platz: 'waechterin', quelle: ['waechterin', [-0.6, 1.3, 0]],
      ich: ['waechterin', [-3, 0, 0.6]], du: ['waechterin', [-3, 0, -0.6]], front: 90, vonAuge: ['waechterin', [-7, 2.8, 1.2]], bisAuge: ['waechterin', [-6.6, 2.4, 0]], von: -14, bogen: 56, nach: 132, nochmal: -24 } },
    { id: 'finale.gabe', place: 'himmelsinseln', after: { chapter: 'finale', step: 'gabe' }, cast: { ich: { at: '$ich', face: '$quelle' }, du: { at: '$du', face: '$quelle' } },
      props: { stein: { kind: 'glimmstein', at: ['herz', [0, 0.45, 0]], glow: 0.6, turn: 20, size: 0.8 } },
      values: { ort: 'himmelsinseln', art: 'freiform', gabe: 'Freies Formen', sagt: 'Kopiert, dreht und spiegelt Bauwerke', klang: 'gift.form', farbe: [206, 184, 255], hoch: 2.5, quelle: ['herz', [0, 0.6, 0]],
        ich: ['herz', [0.6, -1, 2]], du: ['herz', [-0.6, -1, 2]], front: 180, vonAuge: ['herz', [1.2, 1.4, 6]], bisAuge: ['herz', [0, 1.1, 5.8]], von: -28, bogen: 56, nach: 118, nochmal: -20 } },
  ],
};
