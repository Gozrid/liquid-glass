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
// lanternMinute(minute) → Minute für skyAt am Tag des Lichterabends (G21): bis 14:00 wie immer, dann dämmert es in drei Stunden, und um 17:00 steht
//   der Nachthimmel. Danach holt die Uhr ihn bis 02:00 (Ende des Spieltags) ein. Stetig und nie rückwärts, 00:00 bis 06:00 zählen zum Vortag.
// SUNRISE, SUNSET   Minuten, zu denen die Sonne den Horizont kreuzt (05:30 und 20:30)
//
// Wetter (11.9): weatherLook, weatherColor, flashAt, WEATHER_KINDS – siehe Abschnitt am Ende der Datei.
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

// Lichterabend: Beginn der Dämmerung, erster Nachthimmel (17:00 zeigt den von 21:40), Ende des Spieltags
const LANTERN = { from: 840, dark: 1020, to: 1560, shift: 280 };
/** Uhrzeit, deren Himmel am Tag des Lichterabends zu sehen ist. Nur fürs Bild, die Spieluhr bleibt. */
export function lanternMinute(minute) {
  const m = minute < 360 ? minute + DAY : minute, { from, dark, to, shift } = LANTERN;
  if (m <= from || m >= to) return minute;
  return (m + shift * (m < dark ? smooth((m - from) / (dark - from)) : 1 - smooth((m - dark) / (to - dark)))) % DAY;
}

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

// ---------- Wetter (technik.md 11.9) ----------
// WEATHER_KINDS = ['sun', 'rain', 'storm', 'snow', 'fog']
// weatherLook(weather, { time = 0, fogFar = 112 }) → { kind, strength, grey, dim, far, near, fogMax, even, flash, rain, snow }
//   weather  { kind, strength: 0…1 } aus draw; fehlt es oder ist die Art unbekannt: Sonne (wie bisher)
//            Nebel in Szenen bis 2: even 0…1 macht den Dunst überall gleich hell, auch unter Dächern und Laub, und schluckt den Schein der Laternen
//   grey     0…1 wie stark Himmel und Dunst zur gleich hellen Graufarbe gehen (bedeckt), Sonne, Mond und Sterne verblassen mit
//   dim      Faktor auf das Himmelslicht (Regen 0,82, Gewitter 0,7 bei voller Stärke): das Licht aus sky bleibt maßgeblich
//   far, near, fogMax   Dunst: Nebel rückt bis 34 Blöcke heran (ab 4 Blöcken), Regen und Schnee auf gut die Hälfte bis zwei Drittel
//   flash    0…1 Aufhellen bei Gewitter: in jedem Abschnitt von 6 s mit fester Wahrscheinlichkeit ein Doppelblitz (aus time)
//   rain, snow   Zahl der Teilchen um die Kamera
export const WEATHER_KINDS = Object.freeze(['sun', 'rain', 'storm', 'snow', 'fog']);
const hash1 = (n) => { let h = Math.imul((n | 0) ^ 0x9e3779b9, 2654435761); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296; };

/** Aufhellen eines Gewitters zur Zeit t (Sekunden), 0…1. */
export function flashAt(t) {
  const slot = Math.floor(t / 6);
  if (hash1(slot * 3 + 1) > 0.5) return 0;
  const start = slot * 6 + hash1(slot * 3 + 2) * 5;
  const d = t - start;
  if (d < 0 || d > 0.7) return 0;
  return Math.max(Math.exp(-d * 16), d > 0.2 ? 0.75 * Math.exp(-(d - 0.2) * 9) : 0);
}

/** Sekunden vom Blitz, der zur Zeit t aufhellt, bis zu seinem Donner: 0,6 bis 2,5, fest je Blitz. */
export const thunderDelay = (t) => 0.6 + 1.9 * hash1(Math.floor(t / 6) * 3 + 3);

export function weatherLook(weather, { time = 0, fogFar = 112 } = {}) {
  const kind = WEATHER_KINDS.includes(weather?.kind) ? weather.kind : 'sun';
  const s = kind === 'sun' ? 0 : Number.isFinite(weather?.strength) ? Math.max(0, Math.min(1, weather.strength)) : 1;
  const base = { kind, strength: s, grey: 0, dim: 1, far: fogFar, near: fogFar * 0.45, fogMax: 0.92, even: 0, flash: 0, rain: 0, snow: 0 };
  const lerp2 = (a, b) => a + (b - a) * s;
  switch (kind) {
    case 'rain': return { ...base, grey: 0.55 * s, dim: lerp2(1, 0.82), far: lerp2(fogFar, fogFar * 0.6), near: lerp2(fogFar * 0.45, fogFar * 0.15), rain: Math.round(900 * s) };
    case 'storm': return { ...base, grey: 0.75 * s, dim: lerp2(1, 0.7), far: lerp2(fogFar, fogFar * 0.5), near: lerp2(fogFar * 0.45, fogFar * 0.1), rain: Math.round(1300 * s), flash: flashAt(time) * s };
    case 'snow': return { ...base, grey: 0.45 * s, dim: lerp2(1, 0.92), far: lerp2(fogFar, fogFar * 0.6), near: lerp2(fogFar * 0.45, fogFar * 0.12), snow: Math.round(900 * s) };
    case 'fog': {
      // über 1 (nur Szenen): eine helle, gleichmäßige Wand, vor der Figuren und Blöcke dunkle Umrisse werden
      const thick = Math.max(0, Math.min(1, (weather.strength ?? 1) - 1));
      return { ...base, grey: 0.7 * s, dim: lerp2(1, 0.9) * (1 - 0.85 * thick), far: lerp2(fogFar, 34) - 24 * thick, near: lerp2(fogFar * 0.45, 4) - 3 * thick, fogMax: lerp2(0.92, 1), even: Math.min(1, 1.5 * thick) };
    }
    default: return base;
  }
}

/** Farbe unter Wetter: zur gleich hellen Graufarbe (leicht bläulich) gezogen, bei Blitz aufgehellt. */
export function weatherColor(c, look) {
  const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const grey = [l * 0.97 + 0.01, l * 1.0 + 0.01, l * 1.06 + 0.01];
  const m = [0, 1, 2].map((i) => c[i] + (grey[i] - c[i]) * (look?.grey || 0));
  const f = look?.flash || 0;
  return f > 0 ? m.map((v, i) => v + ([0.8, 0.84, 0.95][i] - v) * f * 0.7) : m;
}
