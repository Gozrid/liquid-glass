// sky.js — Glimmertal: Himmel und Himmelslicht über den Tag. Eigentümer: Darstellung (R). Rein: keine Importe, in Node ladbar.
//
// skyAt(minute) → { color, light, sun, moon, stars, zenith, tint, minute }      (technik.md 9.4)
//   minute  Uhrzeit in Spielminuten seit Mitternacht (0…1440, Bruchteile erlaubt; andere Werte werden auf den Tag gefaltet)
//   color   [r,g,b] 0–1 Farbe am Horizont, zugleich die Farbe des Dunsts
//   light   0…1 Stärke des Himmelslichts, nie unter NIGHT_LIGHT
//   sun     Richtung zur Sonne [x,y,z] (Länge 1) oder null, solange sie unter dem Horizont steht
//   moon    Richtung zum Mond oder null am Tag
//   stars   0…1 Sichtbarkeit der Sterne
//   zenith  [r,g,b] Farbe oben am Himmel (Verlauf vom Horizont dorthin)
//   tint    [r,g,b] Farbe des Himmelslichts auf Flächen: tagsüber weiß, morgens und abends warm, nachts kühl (Mondlicht)
// NIGHT_LIGHT   kleinster Wert von light: der unbeleuchtete Hofweg bleibt im Mondlicht erkennbar
// SUNRISE, SUNSET   Minuten, zu denen die Sonne den Horizont kreuzt (05:30 und 20:30)
//
// Weiche Übergänge: Stützpunkte für Nacht, Morgengrauen, Morgen, Tag, Abend und Dämmerung, dazwischen glatt gemischt.
// Die Sonne geht im Osten (+X) auf und im Westen (−X) unter, der Mond folgt nachts derselben Bahn etwas flacher.

export const NIGHT_LIGHT = 0.4;
export const SUNRISE = 330;
export const SUNSET = 1230;
const DAY = 1440;

const NIGHT = { color: [0.1, 0.13, 0.25], zenith: [0.02, 0.03, 0.09], light: NIGHT_LIGHT, tint: [0.68, 0.78, 1] };
const KEYS = [
  [0, NIGHT],
  [285, NIGHT],
  [330, { color: [0.84, 0.55, 0.52], zenith: [0.24, 0.27, 0.5], light: 0.58, tint: [1, 0.8, 0.66] }],     // Morgengrauen
  [390, { color: [0.94, 0.8, 0.68], zenith: [0.42, 0.6, 0.86], light: 0.86, tint: [1, 0.93, 0.83] }],     // Morgen
  [480, { color: [0.62, 0.8, 0.95], zenith: [0.36, 0.6, 0.92], light: 1, tint: [1, 1, 1] }],                // Tag
  [1050, { color: [0.62, 0.8, 0.95], zenith: [0.36, 0.6, 0.92], light: 1, tint: [1, 1, 1] }],
  [1150, { color: [0.98, 0.72, 0.5], zenith: [0.4, 0.5, 0.78], light: 0.82, tint: [1, 0.87, 0.7] }],      // Abend
  [1230, { color: [0.6, 0.4, 0.52], zenith: [0.16, 0.17, 0.36], light: 0.56, tint: [0.95, 0.76, 0.74] }], // Dämmerung
  [1300, NIGHT],
  [DAY, NIGHT],
];

const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

/** Richtung auf einer Bahn von Osten (a = 0) über den höchsten Punkt (a = π/2) nach Westen (a = π). */
const arc = (a, height, tilt) => norm([Math.cos(a), Math.sin(a) * height, tilt]);

/** Himmel zur Uhrzeit. Siehe Kopfkommentar. */
export function skyAt(minute) {
  const m = ((Number(minute) || 0) % DAY + DAY) % DAY;
  let k = 0;
  while (k < KEYS.length - 2 && KEYS[k + 1][0] <= m) k += 1;
  const [m0, a] = KEYS[k];
  const [m1, b] = KEYS[k + 1];
  const t = smooth(m1 > m0 ? (m - m0) / (m1 - m0) : 0);
  const light = Math.max(NIGHT_LIGHT, lerp(a.light, b.light, t));

  // Sonne: über dem Horizont zwischen Auf- und Untergang, etwas darüber hinaus für das Glühen am Rand
  const sa = Math.PI * (m - SUNRISE) / (SUNSET - SUNRISE);
  const sun = sa > -0.12 && sa < Math.PI + 0.12 ? arc(sa, 0.95, -0.32) : null;
  // Mond: dieselbe Richtung, nachts von Sonnenuntergang bis Sonnenaufgang
  const night = DAY - (SUNSET - SUNRISE);
  const ma = Math.PI * (((m - SUNSET) % DAY + DAY) % DAY) / night;
  const moon = ma > -0.12 && ma < Math.PI + 0.12 && !(sa > 0.1 && sa < Math.PI - 0.1) ? arc(ma, 0.8, 0.36) : null;
  const stars = Math.max(0, Math.min(1, (0.7 - light) / (0.7 - NIGHT_LIGHT)));

  return {
    color: mix3(a.color, b.color, t),
    light,
    sun,
    moon,
    stars: stars * stars * (3 - 2 * stars),
    zenith: mix3(a.zenith, b.zenith, t),
    tint: mix3(a.tint, b.tint, t),
    minute: m,
  };
}
