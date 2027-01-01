// invite.js — Glimmertal: Was die eine anstößt, erfährt die andere (Korrekturen B25). Rein, in Node ladbar. Eigentümer: Bedienung (U).
// Vertrag: technik.md 9.10. Alles kommt aus Datensätzen, die beide Geräte ohnehin erhalten.
//
// INVITES   Anlässe { [id]: { text, act?, holds(ctx) → boolean } }. {Name} steht für die andere, {Bedienung} für Taste oder Fläche des Auslösers act.
//           holds sagt, ob der Anlass noch besteht. Ein neuer Anlass braucht eine Zeile hier und eine in absorb().
//           far(ctx) → Text, solange die Bedienung noch nicht wirken kann. Er sagt, was fehlt.
//   ctx     { records, tick, hour, day, me: [x,y,z], other: [x,y,z], festival: Kennung des laufenden Fests | null, atMarket, hasFood,
//             atBasket: Die eigene Figur kann am Korb zustimmen (sim/story.js · travelJoin) }
// createInvites({ actorId, otherId }) → {
//   absorb(delta, { records, tick, explained })   nach jeder Revision, mit dem Stand danach. explained: Den ersten Bauvorschlag erklärt schon B4.
//   frame(dt, { visible, ...ctx }) → { id, text, act, name?, fresh } | null    je Bild. Die Zeit läuft nur, solange die Meldung zu sehen ist.
//                                    fresh: Das ist ihr erstes Bild (Klang)
//   now() → id | null · ready()      gerade sichtbar oder wartend · true, wenn ihre Bedienung jetzt wirkt. Sie endet erst mit ihrem Anlass oder ihrer Zeit.
// }                                  Es gibt immer nur eine Meldung, die neuere ersetzt die ältere.
// nearestGhost(records, otherId, pos) → Zelle | null                nächster Vorschlag der anderen
// edgeTurn(view, point) → Grad | null   Richtung im Bild zu einem Punkt außerhalb: 0 oben, 90 rechts. null: genau voraus

import { HUG_DISTANCE, HUG_WINDOW, gestureDef } from '../content/gestures.js';
import { SHARED_WINDOW } from '../sim/crafting.js';
import { TRAVEL_NEAR, travelAskOf } from '../sim/story.js';

export const INVITE_TIME = 12;          // Sekunden
export const INVITE_NEAR = 10;          // Blöcke: so weit reicht die Bitte um eine Umarmung
export const MEAL_NEAR = 12;
export const GHOST_PAUSE = 200;         // Schritte (10 s) ohne neuen Vorschlag, danach beginnt ein neuer Schwung
export const EVENING = 18;              // ab dieser Stunde sagt die Zeile bei der Uhr, dass die andere schon liegt

const far = (a, b) => (a && b ? Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) : Infinity);

export const INVITES = Object.freeze({
  gesture: { text: '{Name} möchte dich umarmen. {Bedienung}', act: 'gesture',
    far: ({ me, other }) => (far(me, other) > HUG_DISTANCE ? '{Name} möchte dich umarmen. Geh näher hin, dann {Bedienung}.' : null),
    holds: ({ records, tick, me, other }, { otherId }) => {
      const g = records.gesture[otherId];
      return !!gestureDef(g?.kind)?.pair && !g.with && tick - g.tick <= HUG_WINDOW && far(me, other) <= INVITE_NEAR;
    } },
  ghost: { text: '{Name} schlägt etwas vor. {Bedienung} nimmt es an.', act: 'accept',
    holds: ({ records }, { otherId }) => Object.values(records.ghost).some((g) => g.by === otherId) },
  meal: { text: '{Name} isst gerade. Iss mit!',
    holds: ({ records, tick, me, other, hasFood }, { actorId, otherId }) => {
      const m = records.meal[otherId], own = records.meal[actorId];
      return !!m?.table && m.shared !== m.day && hasFood && tick - m.tick <= SHARED_WINDOW && !(own?.table === m.table && own.tick >= m.tick) && far(me, other) <= MEAL_NEAR;
    } },
  rest: { text: '{Name} möchte bis morgen ausruhen.',
    holds: ({ records, hour }, { actorId, otherId }) => !!records.rest[otherId] && !records.rest[actorId] && hour < EVENING },
  festival: { text: '{Name} feiert schon mit. Komm auf den Marktplatz.',
    holds: ({ records, festival, atMarket }, { key, actorId }) => festival === key && !atMarket && !records.villageFestival?.[key]?.by?.[actorId] },
  travel: { text: '{Name} möchte losfahren. {Bedienung} fährt mit.', act: 'use',
    far: ({ atBasket }) => (atBasket ? null : '{Name} möchte losfahren. Geh zum Korb, dann {Bedienung}.'),
    holds: ({ records, tick, me, other }, { otherId }) => travelAskOf(records, tick)?.by === otherId && far(me, other) <= TRAVEL_NEAR },
});

export function createInvites({ actorId, otherId }) {
  let current = null;                   // { id, key, left, seen, ready }
  let ghostTick = -Infinity;            // letzter Vorschlag der anderen
  const offer = (id, key = null) => { current = { id, key, left: INVITE_TIME, seen: false, ready: false }; };
  return {
    absorb(delta, { records, tick, explained = false }) {
      if (delta?.cause?.actorId !== otherId) return;
      for (const { collection, id, value } of delta.records ?? []) {
        if (!value) continue;
        if (collection === 'gesture' && id === otherId && gestureDef(value.kind)?.pair && !value.with) offer('gesture');
        else if (collection === 'meal' && id === otherId && value.table) offer('meal');
        else if (collection === 'rest' && id === otherId) offer('rest');
        else if (collection === 'villageFestival') offer('festival', id);
        else if (collection === 'travelAsk' && value.by === otherId) offer('travel');
        else if (collection === 'ghost' && value.by === otherId && records.ghost[id]) {
          if (tick - ghostTick >= GHOST_PAUSE && !explained) offer('ghost');
          ghostTick = tick;
        }
      }
    },
    frame(dt, { visible, name = '', ...ctx }) {
      if (!current) return null;
      const def = INVITES[current.id];
      if (current.left <= 0 || !def.holds(ctx, { actorId, otherId, key: current.key })) { current = null; return null; }
      const far = def.far?.(ctx) ?? null;
      current.ready = !far;
      if (!visible) return null;
      const fresh = !current.seen;
      current.seen = true;
      current.left -= dt;
      return { id: current.id, text: (far ?? def.text).replace('{Name}', name || 'Die andere'), act: def.act ?? null, fresh };
    },
    now: () => current?.id ?? null,
    ready: () => !!current?.ready,
  };
}

export function nearestGhost(records, otherId, pos) {
  let best = null, least = Infinity;
  for (const g of Object.values(records.ghost ?? {})) {
    if (g.by !== otherId) continue;
    const d = far(g.pos, pos);
    if (d < least) { best = g.pos; least = d; }
  }
  return best;
}

export function edgeTurn(view, point) {
  if (!view || !Array.isArray(point)) return null;
  // Achsen des Bilds wie screenOf (ui/avatar.js)
  const yaw = view.yaw || 0, pitch = view.pitch || 0;
  const f = [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  const r = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const d = point.map((v, i) => v - view.eye[i]);
  const dot = (a) => a[0] * d[0] + a[1] * d[1] + a[2] * d[2];
  const x = dot(r), y = dot(u);
  if (Math.hypot(x, y) < 1e-6) return dot(f) < 0 ? 90 : null;
  // Im Rücken zählt nur die Seite: Oben und unten führten dort in die Irre
  if (dot(f) < 0) return x < 0 ? 270 : 90;
  return (Math.atan2(x, y) * 180 / Math.PI + 360) % 360;
}
