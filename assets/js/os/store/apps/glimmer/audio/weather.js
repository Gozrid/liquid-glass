// weather.js — Glimmertal: Wetter zum Hören, passend zum Bild: Regen unter dem Dach gedämpft, zu jedem Blitz ein Donner. Vertrag: technik.md 11.6.
//
// roofOf(sky) → 0…1                               rein: Dachfaktor aus dem Himmelslicht am Kopf (0 bis 15). Im Freien 1, darunter höchstens 0,6,
//                                                 am Fenster leise, tief im Stollen 0
// rainGain(weather, roof) → 0…1                   rein: Pegel des Dauerklangs rain. weather wie in stage.draw: { kind, strength } oder null
// thunderGain(roof) → 0…1                         rein: drinnen dumpf und leise, aber nie still
// createWeatherSound({ play }) → { step({ weather, time, sky, quiet }), stats() }        play wie sounds.play
//   step   je Bild. weather und time (Sekunden) sind die des Bilds, der Donner gehört damit immer zum eigenen Blitz.
//          sky      Himmelslicht am Kopf, nur wenn neu gelesen. Nur dann wird auch der Regen neu gestellt
//          quiet    Pause: kein Regen, keine neuen und keine ausstehenden Donner

import { flashAt, thunderDelay } from '../render/sky.js';

const RAIN = { rain: 0.5, storm: 0.8 };
const LATE = 0.5;                       // nach einem Standbild oder im Hintergrund: Ein so lange überfälliger Donner entfällt

export const roofOf = (sky) => (sky >= 15 ? 1 : (Math.max(0, sky) / 15) ** 2 * 0.6);
export const rainGain = (weather, roof) => (RAIN[weather?.kind] ?? 0) * Math.min(1, Math.max(0, weather?.strength ?? 1)) * roof;
export const thunderGain = (roof) => 0.5 * (0.3 + 0.7 * roof);

export function createWeatherSound({ play }) {
  let roof = 1, rain = 0, flashing = false, due = [];

  function step({ weather, time, sky = null, quiet = false }) {
    if (sky !== null) roof = roofOf(sky);
    if (quiet) {
      if (rain > 0) play('rain', { gain: rain = 0 });
      due = [];
    } else if (sky !== null) {
      const next = rainGain(weather, roof);
      if (Math.abs(next - rain) > 0.02 || (next === 0 && rain > 0)) play('rain', { gain: rain = next });
    }
    const flash = weather?.kind === 'storm' && weather.strength > 0 && flashAt(time) > 0;
    if (flash && !flashing && !quiet) due.push(time + thunderDelay(time));
    flashing = flash;
    while (due.length && time >= due[0]) if (time - due.shift() < LATE) play('thunder', { gain: thunderGain(roof) });
  }
  return { step, stats: () => ({ roof, rain, due: due.length }) };
}
