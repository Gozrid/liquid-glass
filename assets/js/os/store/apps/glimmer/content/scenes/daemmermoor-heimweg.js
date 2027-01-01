// daemmermoor-heimweg.js — Glimmertal: Die Wächterin findet heim (S19), nach daemmermoor/waechterin. Format: technik.md 17.2.
//
// Sie irrt mit den Schatten draußen auf dem Moor. Beide stellen sich vor das Tor und halten ihre Steinhälften hoch: zwei Lichter, zwischen denen
// der Weg heim führt. Auch die Schatten finden zu ihrem Licht zurück, der Nebel geht. Passt zu beiden Spielweisen, nur der erste Satz ist
// verschieden. Die Gabe folgt mit daemmermoor.gabe.

const at = (x, y, z) => ['waechterin', [x, y, z]];                    // unter dem Bogen, ihr Platz. Tor bei z −3, Becken bei −7, offenes Wasser ab −10
const L = at(-1.55, 0, -4.4), R = at(1.55, 0, -4.4), TOR = at(0, 0, -4.7), MOOR = at(0, -0.4, -11.2), BECKEN = at(0, -0.5, -7.4);
const HOCH = [0, 2.35, 0];
const lichter = (radius, strength, time = 0) => ['ich', 'du'].map((id) => ({ at: [id, HOCH], radius, strength, time }));
const AUFBRUCH = { camera: { shot: 'fahrt', from: at(0, 3, 0.6), to: at(0, 2.5, -0.1), look: at(0, 1.1, -5), lookTo: at(0, 1.3, -7), time: 5 }, move: { ich: { to: L, speed: 1.3 }, du: { to: R, speed: 1.3 } } };

export default {
  id: 'daemmermoor.heimweg', name: 'Die Wächterin findet heim', place: 'daemmermoor', after: { chapter: 'daemmermoor', step: 'waechterin' }, start: 'blende', end: 'blende', alone: true,
  cast: { ich: { at: at(-0.7, 0, -1), face: 0 }, du: { at: at(0.7, 0, -1), face: 0 }, moorwaechterin: { at: MOOR, face: 40, free: true } },
  sky: { hour: 20.7 }, weather: { kind: 'fog', strength: 1.45 }, music: 'still',
  blocks: { balken: { at: 'waechterin', cells: [[-1, 2, -3], [0, 2, -3], [1, 2, -3]], show: 'block.air' } },   // Der Torbalken hinge ihr im Gesicht
  props: { schatten: { kind: 'schatten', count: 6, radius: 2.1, at: MOOR } },
  beats: [
    { when: { peaceful: true }, text: 'Sie hat eure Lichter gesehen. Aber im Nebel verliert sie den Heimweg.', ...AUFBRUCH },
    { when: { peaceful: false }, text: 'Der Kampf ist vorbei. Aber im Nebel sieht sie den Heimweg nicht.', ...AUFBRUCH },
    // Sie irrt über das Wasser
    { camera: { shot: 'fahrt', from: at(-4.4, 1.7, -7.6), to: at(-3.4, 1.5, -8), look: 'moorwaechterin', time: 3.6 }, face: { moorwaechterin: { to: 130, start: 0.8, time: 1.8 } } },
    // Zwei Lichter gehen an
    { camera: { shot: 'fahrt', from: at(0, 3.9, -16.4), to: at(0, 3.3, -14.6), look: at(0, 1.5, -5), time: 5 }, gesture: { ich: { kind: 'lift', start: 0.2 }, du: { kind: 'lift', start: 1 } },
      props: { links: { kind: 'glimmhaelfte', mode: 'links', at: ['ich', HOCH], start: 0.8, size: 0.6, glow: 2 }, rechts: { kind: 'glimmhaelfte', mode: 'rechts', at: ['du', HOCH], start: 1.6, size: 0.6, glow: 2 } }, light: lichter(9, 1, 2.2),
      sound: [{ name: 'story.step', start: 0.8 }, { name: 'story.step', start: 1.6 }], face: { moorwaechterin: { to: TOR, start: 2.4, time: 1.4 } } },
    { say: 'moorwaechterin', text: 'Zwei Lichter. So wie früher.', camera: { shot: 'nah', on: 'moorwaechterin' }, music: 'ort' },
    // Der Weg zwischen den Lichtern
    { camera: { shot: 'fahrt', from: at(0, 2.3, 1.1), to: at(0, 2, 0.5), look: at(0, 1.3, -7), lookTo: at(0, 1.5, -5), time: 6 }, move: { moorwaechterin: { to: TOR, time: 5.6 } }, props: { schatten: { to: BECKEN, time: 6 } } },
    { say: 'moorwaechterin', text: 'Ich suchte das Licht im Nebel, und die Schatten gingen mit mir. Sie sind nur verirrt, so wie ich.', camera: { shot: 'fahrt', from: at(-5.2, 2, -9), to: at(-4.6, 1.8, -8.7), look: at(0.3, 1.2, -5.5), time: 4 }, face: { moorwaechterin: at(0, 0, -8) } },
    // Die Schatten werden wieder Lichter, der Nebel geht
    { camera: { shot: 'fahrt', from: at(0, 1.7, -13.2), to: at(0, 2.3, -14), look: at(0, 1.3, -6), time: 6.5 }, props: { schatten: { mode: 'leuchten', start: 0.8 } }, light: [...lichter(9, 1), { at: at(0, 1.4, -7.4), radius: 8, strength: 0.9, start: 1, time: 3 }],
      weather: { kind: 'fog', strength: 0.4, time: 6 }, sky: { hour: 22, time: 6 }, sound: { name: 'story.gift', start: 1 } },
    // Heim unter den Bogen
    { camera: { shot: 'fahrt', from: at(0, 3.1, -9.6), to: at(0, 2.6, -6.4), look: at(0, 1.4, -3), lookTo: at(0, 1.6, 0.5), time: 5, free: true }, move: { moorwaechterin: { to: 'waechterin', time: 4.4, face: 0 }, ich: { to: at(-0.85, 0, -2), start: 1.6, time: 2.4 }, du: { to: at(0.85, 0, -2), start: 1.6, time: 2.4 } },
      gesture: { ich: { kind: 'carry', start: 2.4 }, du: { kind: 'carry', start: 2.4 } },
      props: { links: { glow: 1, to: at(-0.18, 1.55, -1.7), start: 2.4, time: 1.8 }, rechts: { glow: 1, to: at(0.18, 1.55, -1.7), start: 2.4, time: 1.8 } }, light: [...lichter(7, 0.8), { at: at(0, 2.5, 0.4), radius: 8, strength: 0.9, start: 2.5, time: 2 }] },
    { say: 'moorwaechterin', text: 'Euer Stein war einmal das Herz der Krone. Bringt ihn heim.', camera: { shot: 'fahrt', from: at(0, 2.2, -5.6), to: at(0, 2.15, -5.1), look: at(0, 1.2, -0.6), time: 4 }, face: { ich: at(0, 0, -1.4), du: at(0, 0, -1.4) },
      props: { links: { glow: 1.2 }, rechts: { glow: 1.2 } } },
    // Alle drei unter dem Bogen, über dem Wasser schweben die Lichter
    { camera: { shot: 'fahrt', from: at(0, 2.6, -6), to: at(0, 5.6, -10.5), look: at(0, 1.4, 0), lookTo: at(0, 1.2, -1.5), time: 7, free: true }, gesture: { moorwaechterin: 'beruhigen', ich: { kind: 'nod', start: 0.8 }, du: { kind: 'nod', start: 1.1 } }, face: { ich: 'moorwaechterin', du: 'moorwaechterin' } },
  ],
};
