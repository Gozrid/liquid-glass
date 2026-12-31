// daemmermoor-heimkehr.js — Glimmertal: Ein Satz für Mira (S45), nach daemmermoor/heimkehr. Format: technik.md 17.2.
//
// Abend an Miras Tisch. Über der Abschrift leuchtet eine Zeile, die bisher im Nebel aufhörte. Den Satz hat sie schon ergänzt, das sagt sie
// beim Reden davor. Die Szene zeigt ihn: Das Licht fällt auf das Ende, das bisher fehlte.

const at = (x, y, z) => ['work.mira', [x, y, z]];
const BLATT = at(0, 1.02, -1), OBEN = at(0, 2.75, -1.6), UNTEN = at(0, 2.2, -1.6);

export default {
  id: 'daemmermoor.heimkehr', name: 'Ein Satz für Mira', place: 'lindhain', after: { chapter: 'daemmermoor', step: 'heimkehr' }, start: 'blende', end: 'blende',
  cast: { eins: { at: at(-1.2, 0, -0.9), face: BLATT }, zwei: { at: at(1.25, 0, -0.9), face: BLATT }, mira: { at: at(0, 0, -1.95), face: 180 } },
  sky: { hour: 21.4 }, weather: 'sun', music: 'still',
  beats: [
    { camera: { shot: 'fahrt', from: at(0.7, 2.2, 3.8), to: at(0.5, 1.95, 3), look: at(0, 1.4, -1.4), time: 4.2 }, light: { at: at(0, 2, -0.3), radius: 5, strength: 0.7 }, face: { mira: BLATT },
      props: { zeile: { kind: 'schrift', mode: 'dunkel', at: OBEN, yaw: 180, count: 9, size: 0.34, start: 0.8 } }, sound: { name: 'lore.read', start: 0.8, gain: 0.7 } },
    { say: 'mira', text: 'Hier hörte der Stein auf. Mitten im Nebel. Das hat mich nie schlafen lassen.', camera: { shot: 'fahrt', from: at(0.45, 1.9, 2.3), to: at(0.4, 1.85, 1.8), look: at(0, 1.85, -1.8), time: 4 } },
    // Drei helle Runen unter der Zeile: das Ende, das bisher fehlte
    { text: 'Darunter stehen jetzt drei Wörter. Die Tinte ist noch feucht.', camera: { shot: 'fahrt', from: at(0.4, 2.1, 2.9), to: at(0.2, 2, 2.4), look: at(0, 1.75, -1.5), time: 5 }, face: { mira: BLATT, eins: { to: UNTEN, start: 1.2 }, zwei: { to: UNTEN, start: 1.4 } },
      props: { ende: { kind: 'schrift', mode: 'hell', at: UNTEN, yaw: 180, count: 3, size: 0.44, start: 0.6 } }, light: { at: at(0, 2.2, -0.2), radius: 9, strength: 1, start: 0.6, time: 1.6 }, sound: [{ name: 'lore.read', start: 0.6 }, { name: 'story.gift', start: 2.2, gain: 0.6 }],
      particles: { kind: 'funken', at: at(0, 1.6, -1.4), radius: 1.4, count: 34, color: [255, 214, 120], start: 1.4 } },
    { say: 'mira', text: 'So. Und jetzt erzählt mir bitte noch einmal, wie sie heimgefunden hat.', camera: { shot: 'fahrt', from: at(0.35, 1.9, 2.6), to: at(0.5, 2.1, 3.5), look: at(0, 1.5, -1.4), time: 5 }, music: 'lindhain', face: { mira: ['eins', 'zwei'], eins: 'mira', zwei: 'mira' }, gesture: { eins: { kind: 'nod', start: 1.4 }, zwei: { kind: 'nod', start: 1.7 } } },
  ],
};
