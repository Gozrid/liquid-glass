// neben-mira.js — Glimmertal: Schrift im Licht (S34), Schluss von Miras Nebengeschichte. Format: technik.md 17.2.
//
// Nacht am Schrein im Altwald. Zwischen beiden erscheint die Schrift der Former: eine Zeile hell, die nächste dunkel. Jede liest eine. Beide
// bleiben im Spiel, wo sie sind (cast ohne at).

const at = (x, y, z) => ['altwald/waechter', [x, y, z]];
const HELL = at(-0.6, 3, 0), DUNKEL = at(-0.6, 2.35, 0);
const glimmen = { kind: 'funken', at: at(-0.6, 0.4, 0), radius: 3.4, count: 30, color: [190, 235, 150] };

export default {
  id: 'neben.mira', name: 'Schrift im Licht', place: 'lindhain', after: { side: 'mira' }, start: 'blende', end: 'blende', alone: true,
  cast: { eins: {}, zwei: {}, mira: { at: at(-0.2, 0, 0) } },
  sky: { hour: 23 }, weather: 'sun', music: 'still',
  // Die Laterne des Schreins stünde hinter der Schrift
  blocks: { laterne: { at: 'altwald/waechter', cells: [[-1, 2, 0, 'block.air']] } },
  beats: [
    { say: 'mira', text: 'Eine liest die helle Zeile, die andere die dunkle. Und langsam, sonst kleckse ich.',
      show: { eins: { at: at(0.4, 0, -2.3), face: at(0.4, 0, 0) }, zwei: { at: at(0.4, 0, 2.3), face: at(0.4, 0, 0) }, mira: { at: at(-0.2, 0, 0), face: -90 } }, gesture: { mira: 'kneel' },
      light: { at: at(0.8, 1.2, 0), radius: 6, strength: 0.35 }, particles: glimmen, camera: { shot: 'fahrt', from: at(9, 2.4, 0.8), to: at(6.4, 1.9, 0.3), look: at(0, 1.5, 0), time: 5 } },
    // Hell
    { text: '„Wer teilt, was leuchtet …“', camera: { shot: 'fahrt', from: at(5.2, 1.8, 1.6), to: at(4.9, 1.8, 1.1), look: at(0.4, 1.9, -0.4), time: 5 }, gesture: { eins: { kind: 'talk', time: 2.6 } }, particles: glimmen,
      props: { hell: { kind: 'schrift', mode: 'hell', at: HELL, yaw: -90, count: 11, size: 0.44, start: 0.3 } }, light: { at: at(1, 2.6, -0.6), radius: 7, strength: 0.8, time: 1.6 }, sound: { name: 'lore.read', start: 0.2 } },
    // Dunkel
    { text: '„… verliert nichts davon.“', camera: { shot: 'fahrt', from: at(5.2, 1.8, -1.6), to: at(4.9, 1.8, -1.1), look: at(0.4, 1.9, 0.4), time: 5 }, gesture: { zwei: { kind: 'talk', time: 2.6 } }, particles: glimmen,
      props: { dunkel: { kind: 'schrift', mode: 'dunkel', at: DUNKEL, yaw: -90, count: 11, size: 0.44, start: 0.3 } }, sound: { name: 'lore.read', start: 0.2, gain: 0.8 } },
    // Zusammen gelesen spannt sich der Faden
    { camera: { shot: 'fahrt', from: at(6.8, 2.2, 0), to: at(5.2, 1.9, 0), look: at(0.4, 1.7, 0), time: 5 }, music: 'altwald', thread: { eins: 'zwei', zwei: 'eins' }, sound: { name: 'story.gift', start: 0.4, gain: 0.7 }, light: { at: at(1, 2, 0), radius: 10, strength: 1, time: 1.5 },
      particles: { ...glimmen, count: 60 } },
    { say: 'mira', text: 'Zwei Leser. Ich saß jahrelang allein davor und dachte, die Hälfte fehlt.', camera: { shot: 'fahrt', from: at(3.7, 1.7, 0.9), to: at(3.1, 1.65, 0.7), look: at(-0.1, 1.5, 0), time: 5 }, gesture: { mira: null }, thread: { eins: null, zwei: null }, light: [{ at: at(1, 2.2, 0), radius: 9, strength: 1 }, { at: at(0.8, 1.7, 0.3), radius: 4, strength: 1 }], particles: glimmen, face: { mira: at(3, 0, 0.7), eins: 'mira', zwei: 'mira' } },
  ],
};
