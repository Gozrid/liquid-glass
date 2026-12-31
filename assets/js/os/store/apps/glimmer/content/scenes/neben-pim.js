// neben-pim.js — Glimmertal: Glimmer Zwei (S35), Schluss von Pims Nebengeschichte. Format: technik.md 17.2.
//
// Glimmer Zwei ist in der Geschichte ein Drachen: Eine hält die Schnur, die andere rennt, Pim zählt die Anläufe. Der erste geht ins Gras, der
// zweite auf Pims Kopf, der siebte bis vor die Himmelsinseln. Die Wiese liegt hinter dem Hof. Beide bleiben im Spiel, wo sie sind, nur das
// Bild schneidet dorthin (cast ohne at).

const at = (x, y, z) => ['weidenhang/path.end', [x, y, z]];
const HAND = ['eins', [0.15, 1.2, -0.1]];
const HOCH = at(8.5, 16, -3);

export default {
  id: 'neben.pim', name: 'Glimmer Zwei', place: 'lindhain', after: { side: 'pim' }, start: 'blende', end: 'blende', alone: true, wide: true,
  cast: { eins: {}, zwei: {}, pim: { at: at(6, 0, 9.4) } },
  sky: { hour: 15.5 }, weather: 'sun', music: 'hof',
  beats: [
    // Pim zeigt sein Werk
    { say: 'pim', text: 'Das ist Glimmer Zwei! Eine hält, die andere rennt. Ich zähle, das ist das Schwerste.',
      show: { eins: { at: at(4.3, 0, 11), face: 'pim' }, zwei: { at: at(7.7, 0, 11), face: 'pim' }, pim: { at: at(6, 0, 9.4), face: at(6, 0, 14) } }, gesture: { pim: 'lift' },
      props: { drachen: { kind: 'drachen', at: ['pim', [0, 2.75, 0]], yaw: 180, size: 0.9 } }, camera: { shot: 'fahrt', from: at(6.6, 1.2, 15.4), to: at(6.1, 1.45, 14), look: at(6, 1.48, 9.6), time: 4 } },
    // Anlauf eins: mit Schwung ins Gras
    { title: { text: 'Anlauf eins', low: true, start: 0.1, time: 2.6 }, camera: { shot: 'fest', at: at(5.6, 1.7, 17.2), look: at(5.6, 1.7, 9.6) },
      show: { eins: { at: at(2.6, 0, 9.8), face: -90 }, zwei: { at: at(9.8, 0, 9.4), face: 90 }, pim: { at: at(6.6, 0, 7), face: 180 } }, move: { zwei: { to: at(5, 0, 9.4), speed: 4.6 } }, gesture: { pim: 'wave', zwei: 'lift', eins: 'carry' },
      props: { drachen: { at: ['zwei', [0, 2.6, 0]], to: at(4.4, 0.35, 10.6), via: [at(7.6, 3.9, 9.8), at(5.6, 3.6, 10.2)], start: 0.5, time: 1.3, ease: 'an', yaw: 150, tie: HAND } },
      particles: [{ kind: 'staub', at: at(4.4, 0, 10.6), radius: 0.8, count: 18, start: 1.75, time: 0.8 }, { kind: 'blaetter', at: at(4.4, -1.2, 10.6), radius: 0.8, count: 14, color: [120, 176, 84], start: 1.75, time: 0.9 }], sound: { name: 'block.remove', start: 1.75 }, time: 2.8 },
    // Anlauf zwei: Pim steht im Weg
    { title: { text: 'Anlauf zwei', low: true, start: 0.1, time: 2.6 }, show: { zwei: { at: at(9.8, 0, 9.2), face: 90 }, pim: { at: at(5.4, 0, 8.4), face: 180 } }, move: { zwei: { to: at(7, 0, 9.2), speed: 4.6 } }, gesture: { zwei: 'lift', pim: { kind: 'startle', start: 1.6 }, eins: { kind: 'laugh', start: 2 } },
      props: { drachen: { at: ['zwei', [0, 2.6, 0]], to: ['pim', [0, 1.95, 0]], via: [at(7.4, 4.4, 9), at(6, 3.8, 8.6)], start: 0.4, time: 1.2, ease: 'an' } }, sound: { name: 'ship.put', start: 1.6 }, time: 3 },
    // Anlauf sieben: Der Wind greift zu
    { title: { text: 'Anlauf sieben', low: true, start: 0.1, time: 2.6 }, camera: { shot: 'folgen', on: 'zwei', offset: [1.4, 1.5, 6.4], look: ['zwei', [0, 2, 0]] },
      show: { eins: { at: at(-1.4, 0, 9.4), face: -90 }, zwei: { at: at(1.5, 0, 9.2), face: -90 }, pim: { at: at(0, 0, 7.4), face: -90 } }, move: { zwei: { to: at(11.4, 0, 9.2), speed: 4.8 }, pim: { to: at(9, 0, 7), speed: 4.4 } }, gesture: { eins: 'carry', zwei: 'lift' },
      props: { drachen: { at: ['zwei', [0, 2.6, 0]], to: ['zwei', [1.2, 6.4, -1.5]], start: 0.9, time: 1.3, ease: 'an' } }, sound: { name: 'scene.storm', start: 0.6, gain: 0.35 } },
    // Er steigt bis vor die Himmelsinseln
    { camera: { shot: 'fahrt', from: at(1.2, 1, 17.4), to: at(0.6, 0.9, 18.4), look: at(6.4, 5, 5), lookTo: at(7, 8.4, 0), time: 4.4 }, music: 'himmelsinseln', sound: { name: 'story.step', start: 1.4, gain: 0.7 },
      show: { eins: { at: at(2.6, 0, 9.6), face: HOCH }, zwei: { at: at(5, 0, 10.2), face: HOCH }, pim: { at: at(7, 0, 9), face: HOCH } }, gesture: { eins: 'lift', zwei: { kind: 'wave', start: 1.8 }, pim: { kind: 'dance', start: 1.6 } },
      props: { drachen: { at: at(6.4, 6.5, 5), to: HOCH, time: 4.2, ease: 'aus', yaw: 200, size: 1.5, tie: ['eins', [0, 2, 0]] } } },
    { when: { done: 'finale/abspann' }, say: 'pim', text: 'Er fliegt! Er kann eure Inseln sehen! Die sehen ihn bestimmt auch!', camera: { shot: 'fest', at: ['pim', [0.5, 0.35, 2.5]], look: ['pim', [-0.2, 1.42, 0]] }, face: { pim: { to: at(6, 0, 16), start: 0.1 } }, gesture: { pim: 'dance' } },
    // Vor dem Finale weiß Pim noch nichts von den Inseln (G22)
    { when: { open: 'finale/abspann' }, say: 'pim', text: 'Er fliegt! Höher als das Rathaus! Wenn da oben jemand wohnt, winkt der jetzt!', camera: { shot: 'fest', at: ['pim', [0.5, 0.35, 2.5]], look: ['pim', [-0.2, 1.42, 0]] }, face: { pim: { to: at(6, 0, 16), start: 0.1 } }, gesture: { pim: 'dance' } },
    // Von dort oben: drei winzige Leute auf einer Wiese
    { say: 'pim', text: 'Sieben Anläufe! Das muss auf die Karte.', camera: { shot: 'fahrt', from: at(9.2, 17.2, -5.2), to: at(9.8, 18.2, -6.2), look: at(6.6, 7, 3), time: 5 }, face: { pim: HOCH }, gesture: { eins: 'lift', zwei: 'wave', pim: 'wave' } },
  ],
};
