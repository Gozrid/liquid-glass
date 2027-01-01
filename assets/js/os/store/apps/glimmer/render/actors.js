// actors.js — Glimmertal: Figuren, Gesten und Marken aus Quadern zeichnen. Eigentümer: Darstellung (R).
// Die Teilelisten sind rein (in Node prüfbar), die Zeichenschicht braucht einen WebGL-2-Kontext.
//
// SLOT_STYLE = { 1: { shirt, pants, hair, skin }, 2: { … } }      Farben 0–1 der Figuren aus Phase 0 (= DEFAULT_LOOKS je Platz)
// actorParts(actor, { swing = 0, time = 0, partner = null, blocks = null, eye = null, view = null }) → [Teil…]
//   Teil  = { m: Float32Array(16), color: [r,g,b], glow, alpha?, xray?, add? }   alpha < 1 durchscheinend, xray auch durch Wände
//           sichtbar, add: leuchtet additiv (Lichtband, Schimmer; mit Tiefentest, schreibt keine Tiefe)
//   actor = { id, slot, pos, yaw, pitch, look?, held?, gesture?, thread?, hidden? } (technik.md 9.4, 10.6). Fußpunkt pos,
//           Vorderseite bei yaw = 0 nach −Z.
//   look    Look aus content/looks.js: Körperform (schmal, mittel, kraeftig), Frisur (acht), Oberteil (elf), Farben über colorOf,
//           Zubehör extra (7N: Strohhut, Halstuch, Fliegerbrille, Blattkranz, Muschelkette, Grubenlampe, Moorlicht).
//           Fehlt es, gilt DEFAULT_LOOKS[slot]; das ergibt genau die Figuren der Phase 0. Unbekannte Werte fallen auf die Vorgabe.
//   held    Blockkennung: kleiner Block in der rechten Hand (Farbe aus blocks, leuchtende Blöcke leuchten).
//           Kennung aus ITEMS (content/items.js): kleiner zugebundener Beutel in itemDef(id).color.
//   thread  { target: [x,y,z] } aktiver Glimmerfaden: der rechte Arm zeigt zum Ziel (wie bei look, Vorrang vor einer Geste),
//           ein Lichtband in der Farbe des Platzes läuft von der Hand zum Ziel: zwei umeinander gedrehte Lichtfäden um einen
//           feinen hellen Kern mit weichem Hof, wogt leicht mit time, trägt wandernde Funken und endet in einem kleinen Glanz
//           am Ziel. Band und Glanz haben Tiefentest (add).
//   hidden  true (Ich-Sicht, oder Schulterkamera dicht am Kopf): keine Figur, mit thread nur das Band, das in beiden
//           Kameraarten gleich unten rechts im Bild beginnt (aus view), dort, wo die unsichtbare Hand ungefähr wäre.
//   view    { eye, yaw, pitch, fovY, aspect } der Kamera für das Band der verborgenen Figur; fehlt es, gilt das Auge der Figur.
//   gesture { kind, age (Sekunden), target?, with? }: Haltung oder Bewegung je Geste aus GESTURES, weich eingeblendet.
//           look zeigt mit dem Arm auf target und setzt dort einen Leuchtpunkt (xray). hug öffnet die Arme; mit with und
//           partner (Fußpunkt der anderen Figur) dreht sich die Figur ihr zu und schließt die Arme.
//   stone   0…1 Leuchten der eigenen Steinhälfte (7M, Stärke aus stoneGlow in sim/map.js): kleiner Anhänger vor der Brust,
//           Platz 1 trägt die linke, Platz 2 die rechte Hälfte. Ab 0,05 ein additiver Hof, der mit der Stärke wächst und an
//           einem Ort der Geschichte (stone ≥ 0,85) leicht pulsiert. Fehlt stone, gibt es keinen Anhänger (bisheriges Bild).
//   heart   Sekunden seit dem gemeinsamen Essen (H22): Herz wie bei der Geste „Herz“, HEART_TIME lang, ohne deren Haltung
//   swing (−1…1) schwingt Arme und Beine gegenläufig, time (Sekunden) treibt Herz, Leuchtpunkt und Pulsieren,
//   eye (Kameraauge) hält Leuchtpunkte aus der Ferne gut sichtbar.
// markParts(mark, { blocks, time, eye } = {}) → Teile
//   { pos, kind: 'hit' | 'adjacent' }                     zwölf Kantenleisten um die Zelle
//   { pos, kind: 'anchor', anchorKind, active? }          Ankerfähnchen des Baumeisters (ANCHOR_COLORS), dunkler Saum
//   { pos, kind: 'ghost', blockId, mine }                 Bauvorschlag: durchscheinender Block in der Blockfarbe; eigene mit
//                                                         weißem Rahmen, fremde mit rosa Eckwinkeln
//   { pos, kind: 'beacon', slot }                         Leuchtpunkt in der Farbe des Platzes, durch Wände sichtbar
//   { pos: Zelle, kind: 'lit', slot }                     beleuchtetes Saatgut: goldener Schimmer um die Zelle und
//                                                         aufsteigende Funken (add, mit Tiefentest)
//   { pos: Punkt, kind: 'goal' }                          Ziel des Schritts: ruhiger, cremeweißer Leuchtstein ohne Drehung mit
//                                                         Hof und kurzem Strahl nach unten, durch Wände sichtbar (xray).
//                                                         Unterschied zum beacon: Farbe, Ruhe, Strahl nach unten statt oben.
//                                                         Hof und Strahl leuchten additiv (xray und add).
// beaconParts(pos, color, { time, eye }) → Teile           Leuchtpunkt an einem Punkt (Mittelpunkt pos)
// threadParts(from, to, color, { time, eye }) → Teile      Lichtband von from nach to mit Glanz am Ende (alle add)
// threadStart(view) → [x,y,z]                              Anfang des Bands in der Ich-Sicht: unten rechts im Bild
// createBoxLayer(gl) → { drawActors(actors, frame, now), drawBoxes(parts, frame), restore(gl), lose(), dispose(), objects() }
//   frame = { viewProj, eye, fog: [r,g,b], fogNear, fogFar, fogMax, amb: [r,g,b], rawAt?(x, y, z) → Lichtwert der Zelle, skyC?,
//             minLight?, inSight?(pos, radius) → boolean, lights: Float32Array(16),
//             strengths: Float32Array(4), lightCount, blocks?, later?: [], view? }
//   drawBoxes(parts, frame, { add = false }): add zeichnet Leuchtteile mit Ausblendung im Dunst (Mischung ONE setzt der Aufrufer).
//   amb ist das Umgebungslicht für Marken. Eine Figur nimmt das hellere der Zellen an Hüfte und Kopf (rawAt, fehlt es: voller
//   Himmel), wie eine Fläche dort. drawActors zeichnet die festen Teile aller Figuren in einem Aufruf und lässt Figuren aus, die
//   inSight verneint. Punktlichter (xyz + Radius, Stärke) beleuchten Figuren und Marken. drawActors leitet das Schwingen aus der Bewegung je Figur ab (now in Sekunden) und legt durchscheinende und
//   durchsichtbare Teile in frame.later ab (sonst zeichnet es sie gleich mit). drawBoxes zeichnet mit dem eingestellten
//   GL-Zustand; Mischung und Tiefe wählt der Aufrufer. frame.view ({ eye, yaw, pitch, fovY, aspect }) reicht drawActors an
//   actorParts weiter, damit das Band einer verborgenen Figur unten rechts im Bild beginnt. lose() vergisst die Handles nach einem Kontextverlust, restore(gl) legt
//   sie neu an. objects() zählt lebende GPU-Objekte (für Prüfungen).
//   drawProps(props, frame, now) → { tris, soft, glow }   Hof (11.9) instanziert: Pflanzen in einem Aufruf (zwischengespeichert),
//   übrige Teile in einem zweiten; soft und glow legt der Aufrufer später durchscheinend bzw. additiv nach.
//   drawInstances(name, data, count, frame, { add, upload })   Instanzdaten aus packParts zeichnen (auch Wetterteilchen).
//   Instanzprogramm, VAO und Puffer entstehen beim ersten Gebrauch.
// Hof (technik.md 11.9), alle rein:
// actorParts mit actor.rest = { bed: [x,y,z] }: liegende Figur, Kopf auf dem Kissen (−z), Decke, Atmen, „Zzz“.
// actorParts mit actor.fallen: true (Korrektur W11): dieselbe Haltung am Boden, ausgestreckt mit zwei Beinen, ohne Decke und „Zzz“,
//   ohne Geste und Gegenstand. Den Leuchtpunkt darüber setzt play.js.
//   actor.held mit Werkzeug (ITEMS kind 'tool'): Hacke oder Gießkanne, Metall in itemDef(id).color. toolKind(id) → 'hoe' | 'can' | null
// propParts(prop, { time, walk, phase }) → Teile                             je Art wie unten
// fieldParts({ pos, wet }) → Teile                                           gegossen: dunkle Schicht auf dem Feld, sonst nichts
// cropParts({ pos, id, stage, dead }) → Teile    Wuchsform aus CROP_LOOK; Stufe 0 Keim, 1 jung, 2 groß, 3 reif mit Frucht oder
//   Blüte in cropColor(id) (itemDef('item.crop.<n>').color, sonst CROP_LOOK); tot grau und geknickt; unbekannte Art neutral.
// CROP_LOOK = { <name>: { form, leaf, fruit } } (16 Arten) · cropColor(id) → [r,g,b]
// animalParts({ id, pos, yaw, mood, ready }, { walk 0…1, phase, time }) → Teile   Huhn, Ziege, Kuh, Schaf; walk schwingt die Beine,
//   im Stand nickt der Kopf, ready setzt ein Zeichen mit dem Erzeugnis darüber. animalKind(id) → 'chicken' | … | null
// jobParts({ pos, ready }, { time }) → Teile                                 in Arbeit: kleine Dampfwölkchen, fertig: Zeichen
// 7K · Gefahr und Kampf (technik.md 16.8), rein:
// creatureParts({ id, type, pos, yaw, moving, lift, hurt, calm }, { time, eye }) → Teile   Wesen aus creatureProps
//   (sim/creatures.js): Schatten (durchscheinend, warmer Kern, Lavendelaugen, wendet sich der Kamera zu), Moosling, Dornigel,
//   Nebelkröte, Steinkäfer, Nebelfalter, Böenspatz. hurt (Sekunden seit dem Treffer) hellt 0,4 s lang auf. Unbekannt: nichts.
// guardianParts({ id, pos, hits, requiredHits, peaceful }, { time, eye }) → Teile   Wächterfigur aus guardianProps. In Szenen dazu
//   { scene: true, yaw, pose: { kind, age, prev }, speaking, swing } (technik.md 17.5)
//   (sim/encounters.js) in den Farben aus prop.look (GUARDIANS, content/creatures.js), wendet sich der Kamera zu. Über dem Kopf je nötiger
//   Runde eine Kugel, gewonnene leuchten. peaceful: sitzt ruhig mit halb geschlossenen Augen, ohne Kugeln.
//   Kampf (W2): { phase, age (Sekunden seit Beginn), dur (Ticks), zones } → Ausholen, freies Licht in der Brust, Flächen am Boden und ihr Einschlag.
//   Rätsel (G10): calm { n, at } → das Licht wächst mit n, ab at verneigt er sich (age). no = Sekunden seit einer gemeinsamen falschen Antwort: Kopfschütteln
// propParts kennt dafür die Arten 'creature' und 'guardian', drawProps zeichnet sie wie die übrigen Teile.
// toolKind kennt zusätzlich die Waffen 'staff', 'sword', 'sling', 'lantern' (item.weapon.*), toolParts zeichnet sie in der Hand.
// 7F (technik.md 16.4):
// CROP_LOOK_7F = { <crop.n>: { form, leaf, fruit, … } } (24 angehängte Arten: Gemüse, Blumen, Kräuter, Obstbäume, Glimmerpflanzen)
//   cropParts nimmt CROP_LOOK, dann CROP_LOOK_7F, sonst neutral. Bäume (form 'tree'): Setzling, Jungbaum, ausgewachsen,
//   Stufe 3 mit Früchten; bis etwa 2,3 Blöcke hoch über dem Feld. Glimmerpflanzen leuchten (glow) ab dem Keim.
// petParts({ id: 'pet.fox' | 'pet.moth' | 'pet.hedgehog', pos, yaw, mood, gift, wild, sleep }, { walk, phase, time }) → Teile
//   Glimmerwesen (PET_LOOK). props-Eintrag { kind: 'pet', key, … }: drawProps führt es weich nach (Ort und Drehung) und leitet
//   das Laufen aus der Bewegung ab. Der Hof um das Wesen ist additiv (glow), der Rest fest.
// INSTANCE_FLOATS = 24 · packParts(parts, light, out?, at?) → Float32Array (ab at, wächst bei Bedarf)   je Teil Matrix, RGBA, [Himmel, lokal, Leuchten, 0]

import { mul } from './camera.js';
import { LOOKS, DEFAULT_LOOKS, colorOf } from '../content/looks.js';
import { poseDef } from '../content/gestures.js';
import { sceneParts, sceneProp } from './props/scene.js';
import { itemDef } from '../content/items.js';

export const SLOT_STYLE = Object.freeze({
  1: Object.freeze({ shirt: [0.93, 0.47, 0.38], pants: [0.3, 0.35, 0.56], hair: [0.44, 0.27, 0.15], skin: [0.97, 0.8, 0.66] }),
  2: Object.freeze({ shirt: [0.29, 0.68, 0.66], pants: [0.45, 0.34, 0.27], hair: [0.88, 0.72, 0.36], skin: [0.92, 0.74, 0.6] }),
});
const OTHER = { top: [0.7, 0.7, 0.72], bottom: [0.4, 0.4, 0.45], hair: [0.3, 0.3, 0.3], skin: [0.9, 0.78, 0.68], eyes: [0.12, 0.1, 0.12] };
const MOUTH = [0.75, 0.32, 0.3];
const CREAM = [0.96, 0.94, 0.88];
const HEART = [1, 0.42, 0.6];
export const HEART_TIME = 3;            // Sekunden: so lange steht das Herz nach dem gemeinsamen Essen

// ---------- kleine Matrixbausteine (spaltenweise) ----------
const translate = (x, y, z) => { const m = ident(); m[12] = x; m[13] = y; m[14] = z; return m; };
const scale = (x, y, z) => { const m = ident(); m[0] = x; m[5] = y; m[10] = z; return m; };
function ident() { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; }
function rotY(a) { const m = ident(); const c = Math.cos(a), s = Math.sin(a); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; }
function rotX(a) { const m = ident(); const c = Math.cos(a), s = Math.sin(a); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; }
function rotZ(a) { const m = ident(); const c = Math.cos(a), s = Math.sin(a); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; }
const chain = (...ms) => ms.reduce((acc, m) => mul(acc, m));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const EYE_WHITE = [0.9, 0.87, 0.82];
const brightness = (c) => 0.2126 * c[0] ** 2.2 + 0.7152 * c[1] ** 2.2 + 0.0722 * c[2] ** 2.2;
/** Heben sich die Augen von dunkler Haut ab? Sonst bekommen sie einen hellen Rand, damit der Blick auch im Schatten lesbar bleibt. */
export const eyesStandOut = ({ skin, eyes }) => { const a = brightness(skin) + 0.05, b = brightness(eyes) + 0.05; return a > 0.17 || Math.max(a, b) / Math.min(a, b) >= 2.6; };
const smooth = (t) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
const shade = (c, f) => [c[0] * f, c[1] * f, c[2] * f];
const point3 = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ---------- Aussehen ----------
// Körperformen: Rumpf [Breite, Höhe, Tiefe], Armstärke, Beinquerschnitt, Abstand von Schulter und Hüftgelenk zur Mitte
const BODIES = Object.freeze({
  schmal: { torso: [0.46, 0.62, 0.26], arm: 0.14, leg: [0.19, 0.23], legX: 0.115, shoulder: 0.31 },
  mittel: { torso: [0.54, 0.62, 0.3], arm: 0.16, leg: [0.22, 0.26], legX: 0.13, shoulder: 0.36 },
  kraeftig: { torso: [0.68, 0.64, 0.4], arm: 0.2, leg: [0.27, 0.31], legX: 0.165, shoulder: 0.45 },
});
const known = (field, v, fallback) => (LOOKS[field].some((f) => f.id === v) ? v : fallback);
const pick = (list, n, fallback) => (Number.isInteger(n) && n >= 0 && n < LOOKS[list].length ? colorOf(list, n) : fallback);

/** Formen und Farben einer Figur: aus look, sonst aus DEFAULT_LOOKS[slot], sonst neutral grau. → { body, hair, top, col } */
function styleOf(actor) {
  const base = DEFAULT_LOOKS[actor?.slot] || null;
  const look = actor?.look && typeof actor.look === 'object' ? actor.look : base;
  if (!look) return { body: 'mittel', hair: 'kurz', top: 'hemd', extra: 'ohne', col: OTHER };
  const fb = base ? {
    skin: colorOf('skin', base.skin), hair: colorOf('hairColor', base.hairColor), eyes: colorOf('eyes', base.eyes),
    top: colorOf('topColor', base.topColor), bottom: colorOf('bottomColor', base.bottomColor),
  } : OTHER;
  return {
    body: known('body', look.body, 'mittel'), hair: known('hair', look.hair, 'kurz'), top: known('top', look.top, 'hemd'),
    extra: known('extra', look.extra, 'ohne'),
    col: {
      skin: pick('skin', look.skin, fb.skin), hair: pick('hairColor', look.hairColor, fb.hair), eyes: pick('eyes', look.eyes, fb.eyes),
      top: pick('topColor', look.topColor, fb.top), bottom: pick('bottomColor', look.bottomColor, fb.bottom),
    },
  };
}

// ---------- Haltung ----------
// arm: [vor (rotX), seitlich (rotZ, nach außen positiv)] am Schultergelenk; leg: rotX am Hüftgelenk (positiv nach vorn)
// drop senkt den Körper, roll neigt ihn seitlich, lean beugt den Oberkörper vor, turn dreht ihn, head neigt den Kopf zurück.
const NUMERIC = ['armR0', 'armR1', 'armL0', 'armL1', 'legR', 'legL', 'drop', 'roll', 'lean', 'turn', 'head'];

function neutral(swingA, holding) {
  return {
    armR0: holding ? 0.55 - swingA * 0.25 : -swingA, armR1: 0, armL0: swingA, armL1: 0,
    legR: swingA, legL: -swingA, drop: 0, roll: 0, lean: 0, turn: 0, head: 0,
  };
}

/** Ziel einer Geste. t = Alter in Sekunden, ctx = { local(target) → Richtung im Figurenraum, partnerYaw } */
function gesturePose(kind, t, ctx) {
  const w = Math.sin(t * 10);
  switch (kind) {
    case 'wave': return { armR0: 3.0, armR1: 0.45 + 0.32 * w, head: 0.08 };
    case 'heart': return { armR0: 1.0, armR1: -0.38, armL0: 1.0, armL1: -0.38, head: 0.12, heart: true };
    case 'thumbs': return { armR0: 1.35, armR1: 0.05, head: 0.06 * Math.sin(t * 7), thumb: true };
    case 'come': return { armR0: 1.4 + 0.5 * Math.sin(t * 9), armR1: -0.05, lean: 0.08, palm: true };
    case 'look': {
      const v = ctx.local;
      if (!v) return { armR0: 1.75, armR1: 0, point: true };
      return { armR0: Math.atan2(-v[2], -v[1]), armR1: Math.asin(clamp(v[0], -1, 1)), point: true };
    }
    case 'laugh': {
      const b = Math.abs(Math.sin(t * 14));
      return { armR0: 0.55, armR1: -0.32, armL0: 0.55, armL1: -0.32, head: 0.32 + 0.1 * b, drop: 0.035 * b, laugh: true };
    }
    case 'sit': return { legR: 1.5, legL: 1.5, drop: 0.62, armR0: 0.7, armR1: 0.05, armL0: 0.7, armL1: 0.05 };
    case 'dance': {
      const s = Math.sin(t * 6);
      return {
        armR0: 2.9, armR1: 0.35 + 0.4 * s, armL0: 2.9, armL1: 0.35 - 0.4 * s, legR: 0.35 * s, legL: -0.35 * s,
        roll: 0.13 * s, drop: -0.07 * Math.abs(Math.sin(t * 12)), turn: 0.45 * Math.sin(t * 3),
      };
    }
    case 'hug': {
      const close = ctx.partnerYaw !== null;
      return { armR0: 1.35, armR1: close ? 0.12 : 0.62, armL0: 1.35, armL1: close ? 0.12 : 0.62, lean: 0.1, faceTo: close };
    }
    // Haltungen für Szenen (technik.md 17.5)
    case 'talk': {
      const s = Math.sin(t * 3.1), q = Math.sin(t * 1.7 + 1);
      return { armR0: 0.55 + 0.35 * s, armR1: 0.16, armL0: 0.3 + 0.2 * q, armL1: 0.1, head: 0.05 * Math.sin(t * 5.3), lean: 0.03 * q, mouth: 0.5 + 0.5 * Math.sin(t * 17) * Math.sin(t * 5.1) };
    }
    case 'nod': return { head: -0.36 * Math.abs(Math.sin(t * 5.2)) * Math.max(0, 1 - t / 1.7) };
    case 'no': return { headYaw: 0.5 * Math.sin(t * 8.5) * Math.max(0, 1 - t / 1.9), head: -0.06 };
    case 'startle': {
      const j = Math.max(0, 1 - t / 0.45);
      return { armR0: 1.9, armR1: 0.5, armL0: 1.9, armL1: 0.5, lean: -0.14, head: 0.14, drop: -0.3 * Math.sin(Math.PI * j) * j, wide: true };
    }
    case 'kneel': return { legR: 1.5, legL: -0.95, drop: 0.4, lean: 0.08, armR0: 0.75, armR1: -0.1, armL0: 0.2, head: -0.12 };
    case 'carry': return { armR0: 1.2, armR1: -0.08, armL0: 1.2, armL1: -0.08, lean: -0.05 };
    case 'lift': return { armR0: 2.75, armR1: -0.12, armL0: 2.75, armL1: -0.12, head: 0.26 };
    // aus dem Sitzen: Becher heben, kurz schwenken, wieder absetzen und sitzen bleiben
    case 'prost': { const up = smooth(t / 0.6) * (1 - smooth((t - 2.2) / 0.6)); return { ...gesturePose('sit', t, ctx), armR0: 0.7 + 1.35 * up, armR1: 0.05 + 0.12 * up * Math.sin(t * 5), head: 0.16 * up }; }
    // Hand in Hand hintereinander: der eine Arm reicht nach vorn, der andere zurück
    case 'reigen': return { armR0: 1.15, armR1: 0.12, armL0: -0.95, armL1: 0.12, drop: -0.07 * Math.abs(Math.sin(t * 7)), roll: 0.05 * Math.sin(t * 7) };
    case 'clap': { const s = 0.5 + 0.5 * Math.sin(t * 15); return { armR0: 1.35, armR1: 0.1 - 0.5 * s, armL0: 1.35, armL1: 0.1 - 0.5 * s, head: 0.08, drop: -0.02 * s }; }
    default: return {};
  }
}

const HEART_ROWS = [[[-1, 1], [1, 1]], [[-2, 5]], [[-2, 5]], [[-1, 3]], [[0, 1]]];   // [Spalte des linken Rands, Breite]

/** Leuchtpunkt: Kern, Hof und Strahl, sichtbar durch Wände. Siehe Kopfkommentar. */
export function beaconParts(pos, color, { time = 0, eye = null } = {}) {
  const [x, y, z] = pos;
  const dist = eye ? Math.hypot(eye[0] - x, eye[1] - y, eye[2] - z) : 6;
  const s = clamp(dist * 0.03, 0.22, 2.4) * (1 + 0.12 * Math.sin(time * 5));
  const spin = chain(translate(x, y, z), rotY(time * 1.5), rotX(0.6155), rotZ(Math.PI / 4));
  return [
    { m: chain(spin, scale(s, s, s)), color, glow: 1, xray: true },
    { m: chain(spin, scale(s * 0.45, s * 0.45, s * 0.45)), color: [1, 1, 1], glow: 1, xray: true },
    { m: chain(translate(x, y, z), rotY(time * -0.8), scale(s * 2.2, s * 2.2, s * 2.2)), color, glow: 1, alpha: 0.22, xray: true },
    { m: chain(translate(x, y + s * 4, z), scale(s * 0.16, s * 6, s * 0.16)), color, glow: 1, alpha: 0.35, xray: true },
  ];
}

// ---------- Glimmerfaden ----------
const WHITE_GOLD = [1, 0.96, 0.84];

/** Quader von a nach b mit quadratischem Querschnitt t (über die Enden um t/2 verlängert, damit Glieder nahtlos anschließen). */
function segment(a, b, t) {
  const d = sub(b, a);
  const len = Math.hypot(d[0], d[1], d[2]);
  const e = len > 1e-6 ? [d[0] / len, d[1] / len, d[2] / len] : [0, 1, 0];
  let u = cross(e, [0, 1, 0]);
  if (Math.hypot(u[0], u[1], u[2]) < 1e-3) u = [1, 0, 0];
  u = norm(u);
  const v = cross(u, e);
  const L = len + t * 0.5;
  const m = new Float32Array(16);
  m[0] = e[0] * L; m[1] = e[1] * L; m[2] = e[2] * L;
  m[4] = u[0] * t; m[5] = u[1] * t; m[6] = u[2] * t;
  m[8] = v[0] * t; m[9] = v[1] * t; m[10] = v[2] * t;
  m[12] = (a[0] + b[0]) / 2; m[13] = (a[1] + b[1]) / 2; m[14] = (a[2] + b[2]) / 2; m[15] = 1;
  return m;
}

/** Lichtband von from nach to: zwei umeinander gedrehte Lichtfäden um einen feinen Kern, weicher Hof in zwei Lagen, wandernde
 *  Funken, Glanz am Ziel. Siehe Kopfkommentar. */
export function threadParts(from, to, color, { time = 0, eye = null } = {}) {
  if (!point3(from) || !point3(to)) return [];
  const c = Array.isArray(color) ? color : [1, 1, 1];
  const parts = [];
  const full = sub(to, from);
  const span = Math.hypot(full[0], full[1], full[2]);
  const dir = span > 1e-6 ? [full[0] / span, full[1] / span, full[2] / span] : [0, 0, -1];
  // das Band endet knapp vor dem Ziel, damit Glanz und Band nicht in der Blockfläche verschwinden
  const end = [to[0] - dir[0] * 0.06, to[1] - dir[1] * 0.06, to[2] - dir[2] * 0.06];
  const L = Math.max(0, span - 0.06);
  let u = cross(dir, [0, 1, 0]);
  if (Math.hypot(u[0], u[1], u[2]) < 1e-3) u = [1, 0, 0];
  u = norm(u);
  const v = cross(u, dir);
  const amp = Math.min(0.2, 0.06 + L * 0.01);
  // Mittellinie: leichtes Wogen quer zum Band, an beiden Enden festgehalten
  const at = (s) => {
    const env = Math.sin(Math.PI * s);
    const a = env * amp * Math.sin(s * L * 1.3 - time * 2.6);
    const b = env * amp * 0.7 * Math.sin(s * L * 0.9 - time * 1.9 + 1.3);
    return [from[0] + dir[0] * L * s + u[0] * a + v[0] * b, from[1] + dir[1] * L * s + u[1] * a + v[1] * b, from[2] + dir[2] * L * s + u[2] * a + v[2] * b];
  };
  // Fäden: Mittellinie plus Drehung um sie (Halbmesser r, Phase wandert mit der Zeit)
  const strand = (s, phase, r) => {
    const q = at(s);
    const w = s * L * 5 - time * 2.2 + phase;
    const cw = Math.cos(w) * r, sw = Math.sin(w) * r;
    return [q[0] + u[0] * cw + v[0] * sw, q[1] + u[1] * cw + v[1] * sw, q[2] + u[2] * cw + v[2] * sw];
  };
  // nahe der Kamera und am Anfang dünner, damit das Band in der Ich-Sicht nicht als Balken ins Bild ragt
  const thin = (p, s) => (eye ? clamp(Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]) / 2.5, 0.2, 1) : 1) * (0.45 + 0.55 * smooth(s / 0.15));
  const core = mix(c, WHITE_GOLD, 0.7);
  const twine = mix(c, WHITE_GOLD, 0.3);
  if (L > 0.02) {
    const n = clamp(Math.ceil(L * 4), 8, 64);
    for (let i = 0; i < n; i += 1) {
      const s0 = i / n, s1 = (i + 1) / n, sm = (s0 + s1) / 2;
      const a = at(s0), b = at(s1);
      const k = thin(at(sm), sm);
      const r = 0.04 * k;
      parts.push({ m: segment(a, b, 0.016 * k), color: core, glow: 1, alpha: 0.9, add: true });
      parts.push({ m: segment(strand(s0, 0, r), strand(s1, 0, r), 0.014 * k), color: twine, glow: 1, alpha: 0.85, add: true });
      parts.push({ m: segment(strand(s0, Math.PI, r), strand(s1, Math.PI, r), 0.014 * k), color: twine, glow: 1, alpha: 0.85, add: true });
      parts.push({ m: segment(a, b, 0.09 * k), color: c, glow: 1, alpha: 0.13, add: true });
      parts.push({ m: segment(a, b, 0.17 * k), color: c, glow: 1, alpha: 0.05, add: true });
    }
    // Funken wandern von der Hand zum Ziel
    for (let i = 0; i < 5; i += 1) {
      const sp = ((time * 0.4 + i / 5) % 1 + 1) % 1;
      if (sp < 0.1) continue;                                  // nicht dicht vor der Kamera aufblitzen
      const p = strand(sp, i * 2.1, 0.07 * thin(at(sp), sp));
      const z = 0.06 * thin(p, sp) * (0.5 + 0.5 * Math.sin(Math.PI * sp));
      parts.push({ m: chain(translate(p[0], p[1], p[2]), rotY(time * 2 + i), rotX(0.6155), rotZ(Math.PI / 4), scale(z, z, z)), color: WHITE_GOLD, glow: 1, alpha: 0.9 * Math.min(1, Math.sin(Math.PI * sp) * 2), add: true });
    }
  }
  // Glanz am Ziel: Hof in zwei Lagen, heller Kern und ein funkelndes Kreuz
  const tw = 0.55 + 0.45 * Math.sin(time * 4.3);
  const g = chain(translate(end[0], end[1], end[2]), rotY(time * 0.7));
  const gem = (z, color, alpha) => parts.push({ m: chain(g, rotX(0.6155), rotZ(Math.PI / 4), scale(z, z, z)), color, glow: 1, alpha, add: true });
  gem(0.42, c, 0.1);
  gem(0.24, c, 0.22);
  gem(0.11, WHITE_GOLD, 0.95);
  parts.push({ m: chain(g, scale(0.5 * tw + 0.12, 0.022, 0.022)), color: WHITE_GOLD, glow: 1, alpha: 0.7, add: true });
  parts.push({ m: chain(g, scale(0.022, 0.5 * tw + 0.12, 0.022)), color: WHITE_GOLD, glow: 1, alpha: 0.7, add: true });
  return parts;
}

/** Anfang des Bands in der Ich-Sicht: 0,6 vor dem Auge, unten rechts im Bild (Bildkoordinaten etwa 0,62 / −0,7). */
export function threadStart({ eye, yaw = 0, pitch = 0, fovY = 1.2, aspect = 1.6 } = {}) {
  if (!point3(eye)) return null;
  const d = 0.6;
  const ty = Math.tan((fovY || 1.2) / 2), tx = ty * (aspect || 1.6);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const f = [-Math.sin(yaw) * cp, sp, -Math.cos(yaw) * cp];
  const r = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const up = cross(r, f);
  const x = 0.62 * tx * d, y = -0.7 * ty * d;
  return [0, 1, 2].map((i) => eye[i] + f[i] * d + r[i] * x + up[i] * y);
}

/** Quaderteile einer Figur in Weltkoordinaten. Siehe Kopfkommentar. */
export function actorParts(actor, { swing = 0, time = 0, partner = null, blocks = null, eye = null, view = null } = {}) {
  const thread = point3(actor?.thread?.target) ? actor.thread.target : null;
  if (actor?.hidden) {
    // Ich-Sicht: keine Figur, nur das eigene Band von unten rechts im Bild zum Ziel
    if (!thread) return [];
    const p0 = actor.pos || [0, 0, 0];
    const v = view && point3(view.eye) ? view : { eye: [p0[0], p0[1] + 1.62, p0[2]], yaw: Number(actor.yaw) || 0, pitch: Number(actor.pitch) || 0 };
    return threadParts(threadStart(v), thread, slotColor(actor.slot), { time, eye: eye || v.eye });
  }
  const st = styleOf(actor);
  // ruhende Figur (11.9): liegt auf dem Bett, ohne Geste und ohne Gegenstand
  if (point3(actor?.rest?.bed)) return restParts(actor, st, actor.rest.bed, { time, blocks });
  if (actor?.fallen && point3(actor.pos)) return restParts(actor, st, [actor.pos[0] - 0.5, actor.pos[1] - 1, actor.pos[2] - 0.5], { time, fallen: true });
  const { col } = st;
  const B = BODIES[st.body];
  const p = actor?.pos || [0, 0, 0];
  const g = actor?.gesture && poseDef(actor.gesture.kind) ? actor.gesture : null;
  const age = g ? Math.max(0, Number(g.age) || 0) : 0;
  let yaw = Number(actor?.yaw) || 0;

  // Partner einer gemeinsamen Umarmung: die Figur wendet sich ihr zu
  let partnerYaw = null;
  if (g?.kind === 'hug' && g.with && Array.isArray(partner)) {
    const dx = partner[0] - p[0], dz = partner[2] - p[2];
    if (Math.hypot(dx, dz) > 0.05) partnerYaw = Math.atan2(-dx, -dz);
  }
  const k = g ? (g.kind === 'prost' ? 1 : smooth(age / 0.3)) : 0;
  if (partnerYaw !== null) yaw += Math.atan2(Math.sin(partnerYaw - yaw), Math.cos(partnerYaw - yaw)) * k;

  // Zielpunkt im Figurenraum (für Zeigen und den Faden), vom rechten Schultergelenk aus
  const toLocal = (target) => {
    const dx = target[0] - p[0], dy = target[1] - p[1] - 1.33, dz = target[2] - p[2];
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const lx = c * dx - s * dz - B.shoulder, lz = s * dx + c * dz;
    const len = Math.hypot(lx, dy, lz);
    return len > 0.05 ? [lx / len, dy / len, lz / len] : null;
  };
  const local = g?.kind === 'look' && Array.isArray(g.target) ? toLocal(g.target) : null;

  const swingA = clamp(swing, -1, 1) * 0.7;
  const holding = typeof actor?.held === 'string' && actor.held !== 'block.air';
  const base = neutral(swingA, holding);
  const want = g ? gesturePose(g.kind, age, { local, partnerYaw }) : {};
  const pose = {};
  for (const key of NUMERIC) pose[key] = key in want ? base[key] + (want[key] - base[key]) * k : base[key];
  // Faden: der rechte Arm zeigt zum Ziel, unabhängig von einer Geste
  const aim = thread ? toLocal(thread) : null;
  if (thread) {
    pose.armR0 = aim ? Math.atan2(-aim[2], -aim[1]) : 1.75;
    pose.armR1 = aim ? Math.asin(clamp(aim[0], -1, 1)) : 0;
  }

  const root = chain(translate(p[0], p[1], p[2]), rotY(yaw));
  const hip = chain(root, rotY(pose.turn), translate(0, -pose.drop, 0));
  const upper = chain(hip, translate(0, 0.76, 0), rotZ(pose.roll), rotX(-pose.lean), translate(0, -0.76, 0));
  const parts = [];
  const box = (m, size, color, glow = 0) => parts.push({ m: chain(m, scale(size[0], size[1], size[2])), color, glow });
  const [W, H, T] = B.torso;
  const front = -T / 2 - 0.006;

  // Beine
  const legAt = (x, a) => chain(hip, translate(x, 0.76, 0), rotX(a), translate(0, -0.38, 0));
  box(legAt(-B.legX, pose.legL), [B.leg[0], 0.76, B.leg[1]], col.bottom);
  box(legAt(B.legX, pose.legR), [B.leg[0], 0.76, B.leg[1]], col.bottom);

  // Rumpf und Oberteil
  const torso = chain(upper, translate(0, 1.06, 0));
  const top = st.top;
  if (top === 'pulli') {
    box(torso, [W + 0.04, H + 0.02, T + 0.04], col.top);
    box(chain(upper, translate(0, 0.78, 0)), [W + 0.07, 0.08, T + 0.07], shade(col.top, 0.8));
    box(chain(upper, translate(0, 1.38, 0)), [0.3, 0.07, 0.22], shade(col.top, 0.8));
  } else {
    box(torso, [W, H, T], col.top);
  }
  if (top === 'latzhose') {
    box(chain(upper, translate(0, 0.98, front)), [W * 0.66, 0.36, 0.02], col.bottom);
    for (const sx of [-1, 1]) box(chain(upper, translate(sx * W * 0.26, 1.24, front)), [0.06, 0.22, 0.02], col.bottom);
    for (const sx of [-1, 1]) box(chain(upper, translate(sx * W * 0.26, 1.13, front - 0.006)), [0.05, 0.05, 0.02], [0.98, 0.84, 0.36]);
    box(chain(upper, translate(0, 0.8, 0)), [W + 0.02, 0.11, T + 0.02], col.bottom);
  } else if (top === 'kleid') {
    box(chain(upper, translate(0, 0.62, 0)), [W + 0.14, 0.34, T + 0.14], col.top);
    box(chain(upper, translate(0, 0.47, 0)), [W + 0.18, 0.06, T + 0.18], shade(col.top, 0.82));
    box(chain(upper, translate(0, 0.81, 0)), [W + 0.02, 0.05, T + 0.02], CREAM);
  } else if (top === 'jacke') {
    box(chain(upper, translate(0, 1.05, front)), [0.14, 0.58, 0.02], CREAM);
    for (const sx of [-1, 1]) {
      box(chain(upper, translate(sx * 0.1, 1.27, front - 0.004)), [0.07, 0.16, 0.02], shade(col.top, 0.78));
      box(chain(upper, translate(sx * W * 0.3, 0.88, front)), [0.11, 0.08, 0.02], shade(col.top, 0.78));
    }
    box(chain(upper, translate(0, 0.74, 0)), [W + 0.04, 0.07, T + 0.04], shade(col.top, 0.85));
  } else {
    topParts(top, { upper, box, W, H, T, front, col });
  }

  if (Number.isFinite(actor?.stone)) parts.push(...stoneParts(upper, front, actor.slot, actor.stone, time));

  // Arme mit Händen; kurze Ärmel bei Latzhose, Kleid und Festtracht. Weste und Tracht zeigen helle Hemdärmel.
  const short = top === 'latzhose' || top === 'kleid' || top === 'tracht';
  const sleeve = top === 'weste' ? CREAM : top === 'tracht' ? CREAM : col.top;
  const armAt = (side, a, b) => chain(upper, translate(side * B.shoulder, 1.33, 0), rotX(a), rotZ(side * b));
  const arm = (side, a, b) => {
    const at = armAt(side, a, b);
    const aw = B.arm;
    if (short) {
      box(chain(at, translate(0, -0.13, 0)), [aw + (top === 'tracht' ? 0.05 : 0.01), 0.27, aw + (top === 'tracht' ? 0.07 : 0.03)], sleeve);
      box(chain(at, translate(0, -0.42, 0)), [aw * 0.9, 0.33, aw * 0.95 + 0.02], col.skin);
    } else {
      box(chain(at, translate(0, -0.27, 0)), [aw, 0.6, aw + 0.02], sleeve);
      if (top === 'pulli' || top === 'jacke' || top === 'strickjacke' || top === 'mantel') box(chain(at, translate(0, -0.52, 0)), [aw + 0.02, 0.07, aw + 0.04], shade(col.top, 0.8));
    }
    box(chain(at, translate(0, -0.6, 0)), [aw - 0.01, 0.1, aw + 0.01], col.skin);
    return at;
  };
  arm(-1, pose.armL0, pose.armL1);
  const rightArm = arm(1, pose.armR0, pose.armR1);
  if (want.thumb) box(chain(rightArm, translate(0, -0.6, -0.12)), [0.06, 0.06, 0.15].map((v) => v * Math.max(0.01, k)), col.skin);
  if (want.palm || want.point || thread) box(chain(rightArm, translate(0, -0.69, 0)), [B.arm - 0.04, 0.1, B.arm - 0.02], col.skin);

  // gehaltener Gegenstand aus ITEMS: kleiner Beutel mit abgebundenem Hals und heller Schnur
  const item = holding ? itemDef(actor.held) : null;
  const tool = item ? toolKind(actor.held) : null;
  if (tool) toolParts(rightArm, tool, rgb01(item.color), box);
  else if (item) {
    const c = [item.color[0] / 255, item.color[1] / 255, item.color[2] / 255];
    box(chain(rightArm, translate(0, -0.82, -0.07)), [0.21, 0.19, 0.2], c);
    box(chain(rightArm, translate(0, -0.71, -0.07)), [0.11, 0.05, 0.11], shade(c, 0.72));
    box(chain(rightArm, translate(0, -0.69, -0.07)), [0.14, 0.022, 0.14], CREAM);
    box(chain(rightArm, translate(0, -0.66, -0.07)), [0.15, 0.035, 0.15], shade(c, 0.85));
  } else if (holding) {
    // gehaltener Block
    const idx = blocks?.index?.[actor.held];
    const def = idx !== undefined ? blocks.list[idx] : null;
    const c = def?.color ? [def.color[0] / 255, def.color[1] / 255, def.color[2] / 255] : [0.8, 0.8, 0.8];
    box(chain(rightArm, translate(0, -0.7, -0.08)), [0.24, 0.24, 0.24], c, def?.light > 0 ? 1 : 0);
  }
  // Lichtband von der Fingerspitze zum Ziel
  if (thread) {
    const tip = chain(rightArm, translate(0, -0.75, 0));
    parts.push(...threadParts([tip[12], tip[13], tip[14]], thread, slotColor(actor.slot), { time, eye }));
  }

  // Kopf mit Gesicht und Frisur
  const look = clamp((Number(actor?.pitch) || 0) * 0.5, -0.6, 0.6);
  const head = chain(upper, translate(0, 1.38, 0), rotY((want.headYaw ?? 0) * k), rotX(clamp(look + pose.head, -0.8, 0.8)));
  const hb = (x, y, z, size, color) => box(chain(head, translate(x, y, z)), size, color);
  hb(0, 0.21, 0, [0.42, 0.42, 0.42], col.skin);                                      // Kopf: oben bei 1,80
  const laughing = !!want.laugh && k > 0.5;
  const eyeH = laughing ? 0.035 : want.wide ? 0.11 : 0.08;
  const mouth = actor?.speaking || want.wide ? clamp(want.wide ? 0.8 : 0.5 + 0.5 * Math.sin(time * 19) * Math.sin(time * 6.3), 0, 1) : 0;
  hb(-0.09, laughing ? 0.26 : 0.24, -0.212, [0.07, eyeH, 0.02], col.eyes);            // Augen nach vorn (−Z)
  hb(0.09, laughing ? 0.26 : 0.24, -0.212, [0.07, eyeH, 0.02], col.eyes);
  if (!laughing && !eyesStandOut(col)) for (const side of [-1, 1]) hb(side * 0.14, 0.24, -0.212, [0.03, eyeH, 0.02], EYE_WHITE);
  if (laughing) {
    hb(0, 0.1, -0.212, [0.16, 0.09, 0.02], [0.62, 0.22, 0.27]);                       // offener, lachender Mund
    hb(0, 0.135, -0.214, [0.12, 0.025, 0.02], [0.98, 0.96, 0.94]);
  } else if (mouth > 0.25) {
    hb(0, 0.105, -0.212, [0.12, 0.03 + 0.06 * mouth, 0.02], [0.5, 0.2, 0.24]);        // sprechender Mund (Szenen)
  } else {
    hb(0, 0.11, -0.212, [0.14, 0.03, 0.02], MOUTH);                                   // Lächeln
    hb(-0.08, 0.13, -0.212, [0.03, 0.03, 0.02], MOUTH);
    hb(0.08, 0.13, -0.212, [0.03, 0.03, 0.02], MOUTH);
  }
  hairParts(st.hair, col, hb);
  if (st.extra !== 'ohne') extraParts(st.extra, { head, upper, box, W, T, front, col });

  // Herz über dem Kopf: Geste „Herz“, oder actor.heart = Sekunden seit dem gemeinsamen Essen (H22)
  const since = want.heart ? age : Number.isFinite(actor?.heart) ? Math.max(0, actor.heart) : null;
  const beat = want.heart ? k : since === null ? 0 : smooth(since / 0.3) * (1 - smooth((since - HEART_TIME + 0.4) / 0.4));
  if (beat > 0) {
    const rise = 2.02 + Math.min(since, 1.2) * 0.12 + 0.04 * Math.sin(since * 4);
    const pop = beat * (1 + 0.18 * Math.sin(since * 9) * Math.exp(-since * 1.5));
    const px = 0.075 * pop;
    const hm = chain(root, translate(0, rise, 0));
    HEART_ROWS.forEach((row, r) => {
      for (const [c0, n] of row) parts.push({ m: chain(hm, translate((c0 + (n - 1) / 2) * px, -r * px, 0), scale(n * px, px, px * 1.6)), color: HEART, glow: 1 });
    });
    parts.push({ m: chain(hm, translate(-1 * px, 0.05 * pop, -px), scale(px * 0.6, px * 0.6, px * 0.4)), color: [1, 0.92, 0.95], glow: 1 });
  }
  // Leuchtpunkt am Ziel von „Schau hier!“
  if (g?.kind === 'look' && Array.isArray(g.target)) parts.push(...beaconParts(g.target, col.top, { time, eye }));
  return parts;
}

// ---------- Kleidung aus 7N ----------
const WEAR_GOLD = [1, 0.84, 0.42];
const STRAW = [0.9, 0.78, 0.45];
const LEATHER = [0.45, 0.3, 0.2];

/** Oberteile ab 7N über dem Rumpf (der Rumpf in col.top ist schon gezeichnet). */
function topParts(top, { upper, box, W, H, T, front, col }) {
  const at = (x, y, z) => chain(upper, translate(x, y, z));
  switch (top) {
    case 'weste':                                                            // Weste über hellem Hemd: Hemdstreifen, Knöpfe
      box(at(0, 1.08, front), [0.16, 0.6, 0.02], CREAM);
      for (const y of [0.92, 1.04, 1.16]) box(at(0.1, y, front - 0.006), [0.04, 0.04, 0.02], shade(col.top, 0.6));
      box(at(0, 1.36, 0), [W * 0.62, 0.06, T + 0.02], CREAM);
      return;
    case 'strickjacke':                                                      // Rippen, Knopfleiste, Bündchen
      for (const y of [0.9, 1.02, 1.14, 1.26]) box(at(0, y, 0), [W + 0.02, 0.025, T + 0.02], shade(col.top, 0.86));
      box(at(0, 1.05, front - 0.004), [0.06, 0.6, 0.02], shade(col.top, 0.7));
      box(at(0, 0.78, 0), [W + 0.05, 0.08, T + 0.05], shade(col.top, 0.8));
      return;
    case 'mantel':                                                           // langer Mantel bis zum Knie, Kragen, Gürtel
      box(at(0, 0.56, 0), [W + 0.08, 0.46, T + 0.08], col.top);
      box(at(0, 0.78, 0), [W + 0.1, 0.07, T + 0.1], shade(col.top, 0.62));
      box(at(0, 0.78, front - 0.05), [0.09, 0.08, 0.02], WEAR_GOLD);
      box(at(0, 1.37, 0.01), [W * 0.8, 0.1, T + 0.06], shade(col.top, 0.82));
      box(at(0, 0.56, front - 0.044), [0.03, 0.46, 0.02], shade(col.top, 0.7));
      return;
    case 'kittel':                                                           // Arbeitskittel mit Schürzentasche
      box(at(0, 0.66, 0), [W + 0.06, 0.26, T + 0.06], col.top);
      box(at(0, 0.84, front - 0.03), [W * 0.6, 0.2, 0.02], shade(col.top, 1.18));
      box(at(0, 0.9, front - 0.036), [W * 0.62, 0.02, 0.02], shade(col.top, 0.7));
      box(at(0, 1.3, front), [0.22, 0.14, 0.02], shade(col.top, 0.85));
      return;
    case 'umhang':                                                           // Glimmerumhang: Cape im Rücken, leuchtender Saum
      box(at(0, 0.82, T / 2 + 0.03), [W + 0.16, 0.92, 0.04], col.top);
      box(at(0, 0.38, T / 2 + 0.03), [W + 0.18, 0.05, 0.05], WEAR_GOLD, 1);
      for (const sx of [-1, 1]) box(at(sx * (W / 2 + 0.06), 1.3, 0), [0.1, 0.1, T + 0.08], col.top);
      box(at(0, 1.34, front - 0.01), [0.1, 0.1, 0.03], WEAR_GOLD, 1);
      return;
    case 'tracht':                                                           // Festtracht: Mieder, weiter Rock mit Borte, Schürze
      box(at(0, 0.6, 0), [W + 0.2, 0.36, T + 0.2], col.top);
      box(at(0, 0.45, 0), [W + 0.22, 0.06, T + 0.22], shade(col.top, 0.62));
      box(at(0, 0.64, front - 0.1), [W * 0.5, 0.3, 0.02], CREAM);
      box(at(0, 1.2, front), [W * 0.4, 0.26, 0.02], CREAM);
      for (const y of [1.1, 1.2, 1.3]) box(at(0, y, front - 0.006), [W * 0.44, 0.02, 0.02], shade(col.top, 0.55));
      return;
    default:
  }
}

/** Zubehör ab 7N am Kopf (Kopfmitte y = 0,21, vorn ist −Z) oder am Oberkörper. */
function extraParts(kind, { head, upper, box, W, T, front, col }) {
  const hb = (x, y, z, size, color, glow = 0) => box(chain(head, translate(x, y, z)), size, color, glow);
  const ub = (x, y, z, size, color, glow = 0) => box(chain(upper, translate(x, y, z)), size, color, glow);
  switch (kind) {
    case 'strohhut':
      hb(0, 0.44, 0.02, [0.7, 0.03, 0.7], STRAW);
      hb(0, 0.52, 0.02, [0.44, 0.14, 0.44], STRAW);
      hb(0, 0.475, 0.02, [0.45, 0.04, 0.45], [0.78, 0.28, 0.26]);
      return;
    case 'halstuch':
      ub(0, 1.36, 0, [W * 0.66, 0.07, T + 0.04], [0.82, 0.28, 0.24]);
      ub(0, 1.27, front - 0.012, [0.14, 0.12, 0.02], [0.82, 0.28, 0.24]);
      return;
    case 'fliegerbrille':
      hb(0, 0.34, 0.02, [0.46, 0.05, 0.46], LEATHER);
      for (const sx of [-1, 1]) {
        hb(sx * 0.09, 0.34, -0.225, [0.13, 0.11, 0.03], [0.72, 0.56, 0.3]);
        hb(sx * 0.09, 0.34, -0.237, [0.09, 0.07, 0.02], [0.55, 0.82, 0.92]);
      }
      return;
    case 'blattkranz':
      for (const [x, z] of [[-0.2, -0.16], [0, -0.22], [0.2, -0.16], [-0.23, 0.05], [0.23, 0.05], [-0.16, 0.2], [0.16, 0.2], [0, 0.23]]) {
        hb(x, 0.43, z, [0.11, 0.06, 0.11], [0.36, 0.62, 0.3]);
      }
      hb(0.12, 0.47, -0.2, [0.06, 0.05, 0.06], [0.95, 0.85, 0.4]);
      return;
    case 'muschelkette':
      for (const [x, y] of [[-0.14, 1.33], [-0.09, 1.27], [0, 1.24], [0.09, 1.27], [0.14, 1.33]]) {
        ub(x, y, front - 0.01, [0.05, 0.05, 0.02], x === 0 ? [0.98, 0.8, 0.82] : [0.97, 0.94, 0.86]);
      }
      return;
    case 'grubenlampe':
      hb(0, 0.36, 0.02, [0.46, 0.05, 0.46], LEATHER);
      hb(0, 0.37, -0.245, [0.12, 0.1, 0.06], [0.5, 0.5, 0.52]);
      hb(0, 0.37, -0.28, [0.08, 0.06, 0.02], [1, 0.92, 0.6], 1);
      return;
    case 'moorlicht':
      ub(-W * 0.24, 1.22, front - 0.012, [0.08, 0.08, 0.02], [0.45, 0.32, 0.2]);
      ub(-W * 0.24, 1.22, front - 0.024, [0.05, 0.05, 0.02], [0.55, 1, 0.86], 1);
      return;
    default:
  }
}

/** Frisuren im Kopfraum (Kopf 0,42 groß, Mitte bei y = 0,21, vorn ist −Z). */
function hairParts(kind, col, hb) {
  const c = col.hair;
  switch (kind) {
    case 'kurz':
      hb(0, 0.4, 0.03, [0.45, 0.1, 0.46], c);
      hb(0, 0.3, 0.2, [0.45, 0.3, 0.08], c);
      return;
    case 'bob':
      hb(0, 0.4, 0.02, [0.46, 0.11, 0.47], c);
      hb(0, 0.24, 0.2, [0.46, 0.38, 0.09], c);
      hb(-0.218, 0.24, 0.02, [0.05, 0.34, 0.42], c);
      hb(0.218, 0.24, 0.02, [0.05, 0.34, 0.42], c);
      hb(0, 0.355, -0.214, [0.42, 0.08, 0.03], c);
      return;
    case 'lang':
      hb(0, 0.4, 0.03, [0.46, 0.11, 0.47], c);
      hb(0, 0.1, 0.215, [0.47, 0.66, 0.09], c);
      hb(-0.222, 0.18, 0.06, [0.05, 0.5, 0.32], c);
      hb(0.222, 0.18, 0.06, [0.05, 0.5, 0.32], c);
      hb(-0.07, 0.36, -0.214, [0.28, 0.07, 0.03], c);
      return;
    case 'zopf':
      hb(0, 0.4, 0.03, [0.45, 0.1, 0.46], c);
      hb(0, 0.3, 0.2, [0.45, 0.3, 0.08], c);
      hb(0, 0.14, 0.27, [0.13, 0.13, 0.12], c);
      hb(0, 0.01, 0.29, [0.11, 0.13, 0.11], c);
      hb(0, -0.11, 0.3, [0.07, 0.05, 0.07], col.top);
      hb(0, -0.19, 0.3, [0.1, 0.12, 0.1], c);
      return;
    case 'locken':
      hb(0, 0.41, 0.02, [0.48, 0.12, 0.48], c);
      for (const [x, y, z] of [[-0.16, 0.47, -0.12], [0.16, 0.47, -0.12], [-0.16, 0.47, 0.14], [0.16, 0.47, 0.14], [0, 0.5, 0.02],
        [-0.25, 0.3, 0.08], [0.25, 0.3, 0.08], [-0.24, 0.16, 0.14], [0.24, 0.16, 0.14]]) hb(x, y, z, [0.16, 0.15, 0.16], c);
      hb(0, 0.24, 0.22, [0.5, 0.38, 0.12], c);
      return;
    case 'dutt':
      hb(0, 0.4, 0.03, [0.45, 0.09, 0.46], c);
      hb(0, 0.3, 0.2, [0.45, 0.28, 0.08], c);
      hb(0, 0.5, 0.11, [0.2, 0.15, 0.2], c);
      hb(0, 0.44, 0.11, [0.22, 0.03, 0.22], col.top);
      return;
    case 'kappe':
      hb(0, 0.27, 0.2, [0.45, 0.2, 0.07], c);
      hb(0, 0.42, 0.02, [0.47, 0.13, 0.47], col.top);
      hb(0, 0.37, -0.3, [0.4, 0.03, 0.2], shade(col.top, 0.8));
      hb(0, 0.495, 0.02, [0.06, 0.03, 0.06], CREAM);
      return;
    default:                                                                   // glatze: keine Haare
  }
}

/** Farben der Ankermarken je Art (0–1), unbekannte Arten weiß. */
export const ANCHOR_COLORS = Object.freeze({
  spawn: Object.freeze([0.2, 0.86, 1]),       // Startplatz: Himmelblau
  door: Object.freeze([1, 0.6, 0.12]),        // Tür: Orange
  path: Object.freeze([1, 0.32, 0.86]),       // Weg: Magenta
});
const SEAM = [0.06, 0.05, 0.08];
const THEIRS = [1, 0.55, 0.78];

/** Ankerfähnchen: dunkler Pfosten mit farbigen Ringen, Fahne mit dunklem Saum, Bodenrahmen farbig mit dunkler Außenkante. */
function anchorParts(mark) {
  const [x, y, z] = mark.pos;
  const color = ANCHOR_COLORS[mark.anchorKind] || [1, 1, 1];
  const big = mark.active ? 1.25 : 1;
  const parts = [];
  const box = (cx, cy, cz, sx, sy, sz, c) => parts.push({ m: chain(translate(x + cx, y + cy, z + cz), scale(sx, sy, sz)), color: c, glow: 1 });
  // Bodenrahmen: farbige Leisten innen, dunkle Leisten direkt außen daneben (nicht umschließend, beide sichtbar)
  for (const [w, c, t] of [[0.84, color, 0.07], [0.98, SEAM, 0.05]]) {
    const lo = 0.5 - w / 2, hi = 0.5 + w / 2;
    for (const zz of [lo, hi]) box(0.5, 0.03, zz, w + t, 0.04, t, c);
    for (const xx of [lo, hi]) box(xx, 0.03, 0.5, t, 0.04, w + t, c);
  }
  // Pfosten mit Ringen
  const top = 1.5 * big;
  box(0.5, top / 2, 0.5, 0.08, top, 0.08, SEAM);
  for (let i = 0; i < 3; i++) box(0.5, 0.25 + i * 0.45 * big, 0.5, 0.13, 0.16, 0.13, color);
  // Fahne zur +x-Seite: dunkle Platte etwas größer und dünner, die farbige ragt vorn und hinten heraus
  const fw = 0.5 * big, fh = 0.32 * big;
  box(0.5 + 0.04 + fw / 2, top - fh / 2, 0.5, fw + 0.06, fh + 0.06, 0.025, SEAM);
  box(0.5 + 0.04 + fw / 2, top - fh / 2, 0.5, fw, fh, 0.06, color);
  if (mark.active) box(0.5, top + 0.08, 0.5, 0.18, 0.16, 0.18, [1, 1, 1]);
  return parts;
}

/** Bauvorschlag: durchscheinender Block in seiner Farbe; eigener mit vollem weißem Rahmen, fremder mit rosa Eckwinkeln. */
function ghostParts(mark, blocks) {
  const [x, y, z] = mark.pos;
  const idx = blocks?.index?.[mark.blockId];
  const def = idx !== undefined ? blocks.list[idx] : null;
  const color = def?.color ? [def.color[0] / 255, def.color[1] / 255, def.color[2] / 255] : [0.8, 0.8, 0.8];
  const parts = [{ m: chain(translate(x + 0.5, y + 0.5, z + 0.5), scale(0.94, 0.94, 0.94)), color, glow: 0.35, alpha: mark.mine ? 0.5 : 0.36 }];
  const t = 0.04, lo = 0.02, hi = 0.98, len = hi - lo;
  const bar = (cx, cy, cz, sx, sy, sz, c) => parts.push({ m: chain(translate(x + cx, y + cy, z + cz), scale(sx, sy, sz)), color: c, glow: 1 });
  if (mark.mine) {
    for (const a of [lo, hi]) {
      for (const b of [lo, hi]) {
        bar(0.5, a, b, len, t, t, [1, 1, 1]);
        bar(a, 0.5, b, t, len, t, [1, 1, 1]);
        bar(a, b, 0.5, t, t, len, [1, 1, 1]);
      }
    }
    return parts;
  }
  // Schimmert durch Wände, damit man den Vorschlag der anderen auch hinter einer Mauer findet (Korrekturen B25)
  parts.push({ m: chain(translate(x + 0.5, y + 0.5, z + 0.5), scale(0.9, 0.9, 0.9)), color: THEIRS, glow: 1, alpha: 0.16, xray: true });
  const arm = 0.24;
  for (const cx of [lo, hi]) {
    for (const cy of [lo, hi]) {
      for (const cz of [lo, hi]) {
        const dx = cx < 0.5 ? 1 : -1, dy = cy < 0.5 ? 1 : -1, dz = cz < 0.5 ? 1 : -1;
        bar(cx + dx * arm / 2, cy, cz, arm, t * 1.4, t * 1.4, THEIRS);
        bar(cx, cy + dy * arm / 2, cz, t * 1.4, arm, t * 1.4, THEIRS);
        bar(cx, cy, cz + dz * arm / 2, t * 1.4, t * 1.4, arm, THEIRS);
      }
    }
  }
  return parts;
}

/** Farbe eines Platzes: Oberteilfarbe seiner Vorgabefigur. */
const slotColor = (slot) => (DEFAULT_LOOKS[slot] ? colorOf('topColor', DEFAULT_LOOKS[slot].topColor) : [1, 1, 1]);

const GOLD = [1, 0.8, 0.3];
const SPARK = [1, 0.9, 0.56];
const GOAL = [1, 0.97, 0.88];
const GOAL_HALO = [1, 0.9, 0.66];

/** Beleuchtetes Saatgut: goldene Hülle knapp um die Zelle, langsam atmend, dazu aufsteigende Funken ringsum. */
function litParts(mark, time) {
  const [x, y, z] = mark.pos;
  const cx = x + 0.5, cy = y + 0.5, cz = z + 0.5;
  const breathe = 0.5 + 0.5 * Math.sin(time * 2.4);
  const parts = [
    { m: chain(translate(cx, cy, cz), scale(1.08, 1.08, 1.08)), color: GOLD, glow: 1, alpha: 0.15 + 0.08 * breathe, add: true },
    { m: chain(translate(cx, cy, cz), scale(1.2, 1.2, 1.2)), color: GOLD, glow: 1, alpha: 0.06 + 0.04 * breathe, add: true },
  ];
  for (let k = 0; k < 8; k += 1) {
    const rise = ((time * 0.3 + k * 0.37) % 1 + 1) % 1;
    const a = time * 0.7 + k * (Math.PI / 4);
    const r = 0.62 + 0.08 * Math.sin(time + k);
    const tw = Math.abs(Math.sin(time * 3 + k * 1.7));
    const s = 0.055 + 0.03 * tw;
    parts.push({
      m: chain(translate(cx + Math.cos(a) * r, y + 0.1 + rise * 1.1, cz + Math.sin(a) * r), rotY(a), rotX(0.6155), rotZ(Math.PI / 4), scale(s, s, s)),
      color: SPARK, glow: 1, alpha: (0.35 + 0.6 * tw) * Math.sin(Math.PI * rise), add: true,
    });
  }
  return parts;
}

/** Ziel des Schritts: ruhiger Leuchtstein (Spitzen oben und unten), atmender Hof, kurzer Strahl nach unten; durch Wände. */
function goalParts(mark, time, eye) {
  const [x, y, z] = mark.pos;
  const dist = eye ? Math.hypot(eye[0] - x, eye[1] - y, eye[2] - z) : 6;
  const s = clamp(dist * 0.028, 0.2, 2.2);
  const breathe = 0.5 + 0.5 * Math.sin(time * 1.6);
  const gem = (k, color, alpha) => ({ m: chain(translate(x, y, z), scale(1, 1.7, 1), rotX(0.6155), rotZ(Math.PI / 4), scale(s * k, s * k, s * k)), color, glow: 1, alpha, xray: true });
  const beam = Math.min(1.1, Math.max(0.3, s * 3));
  return [
    gem(0.62, GOAL, 1),
    gem(0.3, [1, 1, 1], 1),
    // Hof additiv in zwei Lagen: leuchtet auf dunklen Wänden, statt als graue Kachel zu erscheinen
    { m: chain(translate(x, y, z), scale(1, 1.25, 1), rotX(0.6155), rotZ(Math.PI / 4), scale(s * 1.1, s * 1.1, s * 1.1)), color: GOAL_HALO, glow: 1, alpha: 0.14 + 0.06 * breathe, xray: true, add: true },
    { m: chain(translate(x, y, z), scale(1, 1.25, 1), rotX(0.6155), rotZ(Math.PI / 4), scale(s * 1.9, s * 1.9, s * 1.9)), color: GOAL_HALO, glow: 1, alpha: 0.05 + 0.03 * breathe, xray: true, add: true },
    { m: chain(translate(x, y - beam / 2 - s * 0.5, z), scale(s * 0.12, beam, s * 0.12)), color: GOAL_HALO, glow: 1, alpha: 0.5, xray: true, add: true },
  ];
}

/** Marken: Zielrahmen, Anker, Bauvorschläge, Leuchtpunkte, beleuchtetes Saatgut und Ziel. Siehe Kopfkommentar. */
export function markParts(mark, { blocks = null, time = 0, eye = null } = {}) {
  if (mark?.kind === 'lit' && point3(mark.pos)) return litParts(mark, time);
  if (mark?.kind === 'goal' && point3(mark.pos)) return goalParts(mark, time, eye);
  if (mark?.kind === 'anchor' && Array.isArray(mark.pos)) return anchorParts(mark);
  if (mark?.kind === 'ghost' && Array.isArray(mark.pos)) return ghostParts(mark, blocks);
  if (mark?.kind === 'beacon' && Array.isArray(mark.pos)) return beaconParts(mark.pos, slotColor(mark.slot), { time, eye });
  const [x, y, z] = mark?.pos || [0, 0, 0];
  const color = mark?.kind === 'adjacent' ? [1, 0.86, 0.35] : [1, 1, 1];
  const t = 0.045, lo = -0.012, hi = 1.012, mid = 0.5, len = hi - lo;
  const parts = [];
  const bar = (cx, cy, cz, sx, sy, sz) => parts.push({ m: chain(translate(x + cx, y + cy, z + cz), scale(sx, sy, sz)), color, glow: 1 });
  for (const a of [lo, hi]) {
    for (const b of [lo, hi]) {
      bar(mid, a, b, len, t, t);       // entlang x
      bar(a, mid, b, t, len, t);       // entlang y
      bar(a, b, mid, t, t, len);       // entlang z
    }
  }
  return parts;
}

// ---------- Hof: Werkzeug in der Hand, ruhende Figur (technik.md 11.9) ----------
const IRON_GREY = [0.62, 0.64, 0.68];
const HANDLE = [0.56, 0.4, 0.24];
const BED_COLOR = [0.77, 0.36, 0.39];
const rgb01 = (c) => [c[0] / 255, c[1] / 255, c[2] / 255];

/** Art eines Werkzeugs aus seiner Kennung: 'hoe', 'can', die Waffen aus 7K 'staff', 'sword', 'sling', 'lantern' oder null. */
export function toolKind(id) {
  if (typeof id !== 'string' || itemDef(id)?.kind !== 'tool') return null;
  if (id.startsWith('item.weapon.')) return WEAPON_KIND[id.split('.')[2]] ?? null;
  return id.startsWith('item.tool.hoe.') ? 'hoe' : id.startsWith('item.tool.can.') ? 'can' : null;
}
const WEAPON_KIND = Object.freeze({ staff: 'staff', sword: 'sword', sling: 'sling', lantern: 'lantern' });

/** Werkzeug in der rechten Hand (Armraum der Figur): kleine Hacke bzw. Kanne in der Farbe ihrer Stufe. */
function toolParts(hand, kind, color, box) {
  if (WEAPON_KIND[kind]) { weaponParts(hand, kind, color, box); return; }
  if (kind === 'hoe') {
    const grip = chain(hand, translate(0, -0.66, -0.04), rotX(-0.95));
    box(chain(grip, translate(0, 0, -0.26)), [0.05, 0.05, 0.92], HANDLE);
    box(chain(grip, translate(0, 0, 0.17)), [0.06, 0.06, 0.06], shade(HANDLE, 0.8));
    box(chain(grip, translate(0, -0.06, -0.7)), [0.08, 0.16, 0.08], shade(color, 0.8));
    box(chain(grip, translate(0, -0.16, -0.66)), [0.24, 0.16, 0.035], color);
    box(chain(grip, translate(0, -0.235, -0.655)), [0.25, 0.025, 0.04], shade(color, 1.18));
    return;
  }
  // Gießkanne: Körper unter der Hand, Bügel in der Hand, Tülle nach vorn mit Brause
  const body = chain(hand, translate(0, -0.86, -0.04));
  box(body, [0.2, 0.2, 0.26], color);
  box(chain(body, translate(0, 0.105, 0)), [0.21, 0.02, 0.27], shade(color, 1.15));
  box(chain(body, translate(0, 0.16, 0.02)), [0.04, 0.04, 0.2], shade(color, 0.75));
  box(chain(body, translate(0, 0.13, -0.08)), [0.035, 0.08, 0.035], shade(color, 0.75));
  box(chain(body, translate(0, 0.13, 0.12)), [0.035, 0.08, 0.035], shade(color, 0.75));
  box(chain(body, translate(0, 0.02, -0.2), rotX(0.7), translate(0, 0, -0.08)), [0.045, 0.045, 0.22], shade(color, 0.9));
  box(chain(body, translate(0, 0.12, -0.33)), [0.09, 0.09, 0.04], shade(color, 1.2));
}

/** Ruhende Figur: Kopf auf dem Kissen (−z), Oberkörper und Arme auf der Decke, darunter die Beine, leises Atmen, „Zzz“. */
function restParts(actor, st, bed, { time = 0, blocks = null, fallen = false } = {}) {
  const { col } = st;
  const B = BODIES[st.body];
  const [bx, by, bz] = bed;
  const x = bx + 0.5, top = by + 1;
  const parts = [];
  const box = (m, size, color, glow = 0) => parts.push({ m: chain(m, scale(size[0], size[1], size[2])), color, glow });
  const at = (px, py, pz) => translate(x + px, top + py, bz + pz);
  const idx = blocks?.index?.['block.bed'];
  const bedC = idx !== undefined && blocks.list[idx]?.color ? rgb01(blocks.list[idx].color) : BED_COLOR;
  const breath = 1 + 0.06 * Math.sin(time * 1.6);
  if (fallen) {
    // am Boden: ganzer Rumpf, Arme daneben, Beine ausgestreckt
    box(at(0, 0.11 * breath, 0.75), [B.torso[0], 0.22 * breath, B.torso[1]], col.top);
    for (const sx of [-1, 1]) {
      box(at(sx * B.legX, B.leg[1] / 2, 1.05 + 0.38), [B.leg[0], B.leg[1], 0.76], col.bottom);
      box(at(sx * (B.torso[0] / 2 + B.arm * 0.55), B.arm / 2, 0.72), [B.arm, B.arm, 0.46], col.top);
      box(at(sx * (B.torso[0] / 2 + B.arm * 0.55), B.arm / 2, 1.0), [B.arm * 0.9, B.arm * 0.9, 0.1], col.skin);
    }
  } else {
    // Oberkörper und Schultern in der Farbe des Oberteils
    box(at(0, 0.11 * breath, 0.6), [B.torso[0] * 0.92, 0.22 * breath, 0.3], col.top);
    // Decke über Bauch und Beinen, mit umgeschlagenem Rand, Füße heben sie am Ende leicht an
    box(at(0, 0.1 * breath, 0.8), [0.86, 0.2 * breath, 0.42], bedC);
    box(at(0, 0.2 * breath + 0.012, 0.6), [0.88, 0.03, 0.06], CREAM);
    box(at(0, 0.13, 0.95), [0.56, 0.26, 0.1], shade(bedC, 0.92));
  }
  // Arme auf der Decke
  if (!fallen) for (const sx of [-1, 1]) {
    box(at(sx * (B.torso[0] * 0.46 + 0.05), 0.2 * breath + 0.03, 0.66), [B.arm, B.arm * 0.8, 0.34], col.top);
    box(at(sx * (B.torso[0] * 0.46 + 0.05), 0.2 * breath + 0.03, 0.86), [B.arm * 0.9, B.arm * 0.75, 0.08], col.skin);
  }
  // Kopf: Scheitel zum Kissen, Gesicht nach oben (lokal y → −z, vorn → oben)
  const head = chain(translate(x, top + 0.25, bz + 0.47), rotX(-Math.PI / 2), rotY(Math.PI));
  const hb = (px, py, pz, size, color) => box(chain(head, translate(px, py, pz)), size, color);
  hb(0, 0.21, 0, [0.42, 0.42, 0.42], col.skin);
  // geschlossene Augen: schmale Striche, ruhiger Mund
  hb(-0.09, 0.25, -0.212, [0.08, 0.025, 0.02], col.eyes);
  hb(0.09, 0.25, -0.212, [0.08, 0.025, 0.02], col.eyes);
  hb(0, 0.12, -0.212, [0.1, 0.025, 0.02], MOUTH);
  hairParts(st.hair, col, hb);
  if (fallen) return parts;
  // „Zzz“: drei kleine Z steigen über dem Kopf auf und verblassen
  for (let k = 0; k < 3; k += 1) {
    const rise = ((time * 0.35 + k / 3) % 1 + 1) % 1;
    const s = 0.07 + rise * 0.06;
    const zm = chain(translate(x + 0.18 + rise * 0.25, top + 0.55 + rise * 0.7, bz + 0.3), rotY(0.4), scale(s, s, s));
    const a = 0.85 * Math.sin(Math.PI * rise);
    for (const [px, py, sx2, sy2, rz] of [[0, 0.5, 1, 0.22, 0], [0, -0.5, 1, 0.22, 0], [0, 0, 1.25, 0.2, 0.78]]) {
      parts.push({ m: chain(zm, translate(px, py, 0), rotZ(rz), scale(sx2, sy2, 0.2)), color: [0.88, 0.92, 1], glow: 1, alpha: a });
    }
  }
  return parts;
}

// ---------- Hof: Felder, Pflanzen, Tiere, Arbeit an Stationen (technik.md 11.9) ----------
const GREY_DEAD = [0.46, 0.42, 0.36];
/** Aussehen der 16 Arten aus 11.3: Wuchsform, Blattfarbe, Ersatzfarbe der Ernte (gilt, solange itemDef sie nicht kennt). */
export const CROP_LOOK = Object.freeze({
  'crop.carrot': { form: 'root', leaf: [0.38, 0.7, 0.26], fruit: [0.93, 0.52, 0.17] },
  'crop.lettuce': { form: 'rosette', leaf: [0.5, 0.78, 0.32], fruit: [0.64, 0.88, 0.42] },
  'crop.potato': { form: 'bush', leaf: [0.28, 0.54, 0.24], fruit: [0.76, 0.6, 0.38], bloom: [0.97, 0.95, 0.99] },
  'crop.strawberry': { form: 'berry', leaf: [0.3, 0.6, 0.28], fruit: [0.9, 0.16, 0.2] },
  'crop.marigold': { form: 'flower', leaf: [0.34, 0.6, 0.28], fruit: [0.99, 0.62, 0.1] },
  'crop.tomato': { form: 'stake', leaf: [0.3, 0.58, 0.26], fruit: [0.9, 0.2, 0.14] },
  'crop.corn': { form: 'corn', leaf: [0.44, 0.72, 0.3], fruit: [0.98, 0.84, 0.28] },
  'crop.wheat': { form: 'grain', leaf: [0.5, 0.72, 0.32], fruit: [0.9, 0.75, 0.38] },
  'crop.sunflower': { form: 'sunflower', leaf: [0.34, 0.62, 0.26], fruit: [0.99, 0.82, 0.14] },
  'crop.pumpkin': { form: 'vine', leaf: [0.3, 0.58, 0.26], fruit: [0.95, 0.52, 0.1] },
  'crop.beet': { form: 'root', leaf: [0.32, 0.52, 0.28], stem: [0.68, 0.16, 0.28], fruit: [0.56, 0.1, 0.24] },
  'crop.leek': { form: 'leek', leaf: [0.36, 0.6, 0.5], fruit: [0.9, 0.94, 0.82] },
  'crop.cabbage': { form: 'head', leaf: [0.38, 0.6, 0.5], fruit: [0.62, 0.8, 0.62] },
  'crop.lambs_lettuce': { form: 'tuft', leaf: [0.24, 0.48, 0.22], fruit: [0.32, 0.62, 0.28] },
  'crop.kale': { form: 'kale', leaf: [0.2, 0.42, 0.3], fruit: [0.34, 0.3, 0.48] },
  'crop.mint': { form: 'herb', leaf: [0.34, 0.7, 0.4], fruit: [0.52, 0.84, 0.54], bloom: [0.74, 0.62, 0.92] },
});
const NEUTRAL_CROP = Object.freeze({ form: 'neutral', leaf: [0.44, 0.64, 0.36], fruit: [0.86, 0.84, 0.6] });

/** 7F (technik.md 16.4): Aussehen der 24 angehängten Arten. Eigene Wuchsformen in FORMS_7F, Pastinake und Salbei nutzen
 *  'root' und 'herb'. Bäume ragen über die Feldzelle hinaus (bis etwa 2,3 Blöcke hoch), Glimmerpflanzen leuchten. */
export const CROP_LOOK_7F = Object.freeze({
  'crop.radish': { form: 'bulb', leaf: [0.4, 0.68, 0.3], fruit: [0.84, 0.2, 0.3] },
  'crop.pea': { form: 'trellis', leaf: [0.42, 0.7, 0.32], fruit: [0.5, 0.75, 0.33], bloom: [0.98, 0.98, 0.96], pod: true },
  'crop.tulip': { form: 'cup', leaf: [0.36, 0.6, 0.38], fruit: [0.91, 0.24, 0.36] },
  'crop.chamomile': { form: 'daisy', leaf: [0.46, 0.66, 0.34], fruit: [0.98, 0.96, 0.84], center: [0.98, 0.8, 0.2], size: 0.1 },
  'crop.rhubarb': { form: 'stalks', leaf: [0.3, 0.56, 0.24], fruit: [0.81, 0.27, 0.34] },
  'crop.cucumber': { form: 'trellis', leaf: [0.3, 0.58, 0.26], fruit: [0.33, 0.59, 0.27], bloom: [0.99, 0.86, 0.2], big: true },
  'crop.pepper': { form: 'fruitbush', leaf: [0.26, 0.52, 0.24], fruit: [0.89, 0.19, 0.14], hang: true },
  'crop.blueberry': { form: 'fruitbush', leaf: [0.3, 0.5, 0.34], fruit: [0.27, 0.32, 0.67] },
  'crop.melon': { form: 'melon', leaf: [0.34, 0.6, 0.26], fruit: [0.47, 0.69, 0.36] },
  'crop.lavender': { form: 'spike', leaf: [0.52, 0.62, 0.52], fruit: [0.59, 0.44, 0.84] },
  'crop.onion': { form: 'bulb', leaf: [0.4, 0.64, 0.42], fruit: [0.84, 0.63, 0.33], tall: true },
  'crop.parsnip': { form: 'root', leaf: [0.5, 0.72, 0.36], stem: [0.62, 0.74, 0.44], fruit: [0.93, 0.88, 0.71] },
  'crop.aster': { form: 'daisy', leaf: [0.32, 0.56, 0.3], fruit: [0.67, 0.38, 0.82], center: [0.99, 0.84, 0.3], size: 0.16 },
  'crop.sage': { form: 'herb', leaf: [0.56, 0.66, 0.56], fruit: [0.59, 0.69, 0.59], bloom: [0.52, 0.44, 0.86] },
  'crop.spinach': { form: 'leafy', leaf: [0.22, 0.46, 0.22], fruit: [0.19, 0.47, 0.22] },
  'crop.brussels': { form: 'sprouts', leaf: [0.32, 0.56, 0.36], fruit: [0.43, 0.63, 0.31] },
  'crop.snowdrop': { form: 'bell', leaf: [0.36, 0.58, 0.46], fruit: [0.96, 0.97, 0.99] },
  'crop.thyme': { form: 'cushion', leaf: [0.4, 0.52, 0.36], fruit: [0.69, 0.47, 0.63] },
  'crop.cherry': { form: 'tree', leaf: [0.22, 0.5, 0.24], bark: [0.42, 0.26, 0.2], fruit: [0.77, 0.11, 0.19], shape: 'pair' },
  'crop.pear': { form: 'tree', leaf: [0.4, 0.6, 0.3], bark: [0.5, 0.4, 0.3], fruit: [0.84, 0.78, 0.36], shape: 'long' },
  'crop.apple': { form: 'tree', leaf: [0.3, 0.58, 0.26], bark: [0.46, 0.32, 0.22], fruit: [0.83, 0.22, 0.17], shape: 'round' },
  'crop.glimmerberry': { form: 'glimmerbush', leaf: [0.16, 0.42, 0.44], fruit: [1, 0.78, 0.38] },
  'crop.starlily': { form: 'star', leaf: [0.28, 0.5, 0.56], fruit: [0.59, 0.84, 1] },
  'crop.moonherb': { form: 'moon', leaf: [0.6, 0.66, 0.78], fruit: [0.75, 0.77, 0.98] },
});

const lookOf = (id) => CROP_LOOK[id] || CROP_LOOK_7F[id] || NEUTRAL_CROP;

/** Farbe der Ernte: itemDef('item.crop.<n>').color, sonst die eigene Ersatzfarbe (0–1). */
export function cropColor(id) {
  const name = typeof id === 'string' && id.startsWith('crop.') ? id.slice(5) : null;
  const item = name ? itemDef(`item.crop.${name}`) : null;
  if (item?.color) return rgb01(item.color);
  return lookOf(id).fruit;
}

const WOOD = [0.6, 0.44, 0.26];
const sprout = ({ B, at, leaf, dark }, w = [0.08, 0.014, 0.06]) => {
  B(at(0, 0.04, 0), [0.025, 0.08, 0.025], dark);
  B(at(0.05, 0.085, 0, rotZ(-0.35)), w, leaf);
  B(at(-0.05, 0.085, 0, rotZ(0.35)), w, shade(leaf, 0.9));
};
/** Wuchsformen der 7F-Arten. c = { B, G, at, ring, look, k, fruit, leaf, dark, p }, Fuß in der Mitte der Feldoberkante. */
const FORMS_7F = Object.freeze({
  bulb(c) {
    const { B, at, look, k, fruit, leaf, dark } = c;
    if (k === 0) return sprout(c, look.tall ? [0.02, 0.06, 0.02] : undefined);
    const tall = look.tall ? 1.7 : 1;
    for (let i = 0; i < 2 + k; i += 1) {
      const a = i * 2.4, h = (0.1 + 0.08 * k) * tall;
      B(at(0, 0.02, 0, rotY(a), rotX(-(look.tall ? 0.12 : 0.45)), translate(0, h / 2, 0)), look.tall ? [0.03, h, 0.03] : [0.08, h, 0.02], i % 2 ? leaf : dark);
    }
    if (k >= 2) B(at(0, 0.03, 0), [0.07 + 0.03 * k, 0.05, 0.07 + 0.03 * k], mix(fruit, leaf, k === 3 ? 0 : 0.5));
    if (k === 3) { B(at(0, 0.07, 0), [0.2, 0.15, 0.2], fruit); B(at(0, 0.15, 0), [0.11, 0.04, 0.11], shade(fruit, 1.12)); }
  },
  trellis(c) {
    const { B, at, look, k, fruit, leaf, dark } = c;
    if (k === 0) return sprout(c);
    for (const x of [-0.26, 0.26]) B(at(x, 0.46, 0.18), [0.035, 0.92, 0.035], WOOD);
    for (const y of [0.32, 0.62, 0.9]) B(at(0, y, 0.18), [0.56, 0.025, 0.025], WOOD);
    const h = 0.2 + 0.24 * k;
    B(at(0, h / 2, 0.14), [0.03, h, 0.03], dark);
    for (let i = 0; i < 2 + 2 * k; i += 1) {
      const y = 0.08 + i * h / (2 + 2 * k), x = (i % 2 ? 1 : -1) * (0.08 + 0.03 * (i % 3));
      if (look.big) B(at(x * 1.4, y, 0.1, rotY(i * 0.5), rotZ(0.785)), [0.17 + 0.02 * k, 0.17 + 0.02 * k, 0.025], i % 2 ? leaf : dark);   // Gurke: große Blätter
      else B(at(x, y, 0.12, rotY(i * 0.7)), [0.15, 0.1, 0.03], i % 2 ? leaf : dark);
    }
    if (k === 3) {
      for (const [x, y] of [[-0.15, 0.62], [0.12, 0.48], [-0.05, 0.3], [0.18, 0.75]]) {
        if (look.pod) B(at(x, y, 0.08, rotZ(0.25)), [0.06, 0.17, 0.045], fruit);
        else {
          B(at(x, y - 0.04, 0.04), [0.085, 0.26, 0.085], fruit);
          B(at(x, y - 0.04, 0.0), [0.03, 0.2, 0.01], shade(fruit, 1.35));          // heller Streifen
          B(at(x, y + 0.1, 0.04), [0.03, 0.04, 0.03], dark);
        }
      }
      for (const [x, y] of [[0.05, 0.86], [-0.2, 0.42]]) B(at(x, y, 0.07), [0.07, 0.07, 0.03], look.bloom);
    }
  },
  cup(c) {
    const { B, at, k, fruit, leaf, dark } = c;
    if (k === 0) return sprout(c, [0.05, 0.016, 0.1]);
    const h = 0.14 + 0.12 * k;
    B(at(0, h / 2, 0), [0.03, h, 0.03], dark);
    for (const s of [-1, 1]) B(at(0, 0.01, 0, rotY(s > 0 ? 0.4 : 3.5), rotX(-0.25), translate(0, 0.08 + 0.04 * k, 0)), [0.09, 0.16 + 0.08 * k, 0.025], leaf);
    if (k === 2) B(at(0, h + 0.04, 0), [0.07, 0.1, 0.07], shade(leaf, 1.12));
    if (k === 3) {
      B(at(0, h + 0.07, 0), [0.13, 0.14, 0.13], fruit);
      for (let i = 0; i < 4; i += 1) B(at(0, h + 0.07, 0, rotY(i * Math.PI / 2), translate(0, 0.02, 0.07), rotX(-0.25)), [0.12, 0.16, 0.03], i % 2 ? fruit : shade(fruit, 0.86));
    }
  },
  daisy(c) {
    const { B, at, look, k, fruit, leaf, dark, p } = c;
    if (k === 0) return sprout(c);
    const n = 2 + 2 * k;
    for (let i = 0; i < n; i += 1) {
      const a = i * 2.4, r = 0.05 + 0.07 * (i % 3) * (k / 3);
      const h = (0.12 + 0.09 * k) * (0.8 + 0.4 * cellHash(p[0], i, p[2], 4));
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      B(at(x, h / 2, z), [0.02, h, 0.02], dark);
      B(at(x, h * 0.4, z, rotY(a)), [0.1, 0.015, 0.035], leaf);
      if (k === 2 && i % 2 === 0) B(at(x, h + 0.02, z), [0.05, 0.05, 0.05], shade(leaf, 1.15));
      if (k === 3 && i % 2 === 0) {
        const s = look.size;
        B(at(x, h + 0.01, z, rotY(a)), [s * 2, 0.02, s * 0.7], fruit);
        B(at(x, h + 0.012, z, rotY(a + Math.PI / 2)), [s * 2, 0.02, s * 0.7], fruit);
        B(at(x, h + 0.03, z), [s * 0.7, 0.035, s * 0.7], look.center);
      }
    }
  },
  stalks(c) {
    const { B, at, k, fruit, leaf, dark } = c;
    if (k === 0) return sprout(c, [0.1, 0.014, 0.08]);
    for (let i = 0; i < 2 + k; i += 1) {
      const a = i * 2.2, len = 0.16 + 0.1 * k;
      const stalk = at(0, 0.01, 0, rotY(a), rotX(-0.5));
      B(chain(stalk, translate(0, len / 2, 0)), [0.035 + 0.01 * k, len, 0.035 + 0.01 * k], k === 3 ? fruit : mix(fruit, leaf, 0.55));
      B(chain(stalk, translate(0, len, 0), rotX(-0.6)), [0.2 + 0.07 * k, 0.025, 0.17 + 0.06 * k], i % 2 ? leaf : dark);
    }
  },
  fruitbush(c) {
    const { B, at, look, k, fruit, leaf, dark } = c;
    if (k === 0) return sprout(c);
    const r = 0.08 + 0.05 * k;
    for (let i = 0; i < 4 + 2 * k; i += 1) {
      const a = i * 2.39, h = 0.08 + 0.08 * k * ((i % 3) / 2 + 0.3);
      B(at(Math.cos(a) * r, h, Math.sin(a) * r, rotY(a)), [0.12 + 0.03 * k, 0.1 + 0.02 * k, 0.12], i % 2 ? leaf : dark);
    }
    B(at(0, 0.06 * k, 0), [0.06, 0.12 * k, 0.06], dark);
    if (k === 3) {
      if (look.hang) {
        for (const [x, z, y] of [[0.16, 0.05, 0.22], [-0.14, 0.12, 0.2], [0.02, -0.17, 0.26], [-0.1, -0.08, 0.34]]) {
          B(at(x, y, z), [0.1, 0.16, 0.1], fruit);
          B(at(x, y + 0.095, z), [0.03, 0.04, 0.03], dark);
        }
      } else {
        for (let i = 0; i < 10; i += 1) {
          const a = i * 2.1, rr = 0.12 + 0.07 * (i % 2);
          B(at(Math.cos(a) * rr, 0.16 + 0.08 * (i % 3), Math.sin(a) * rr), [0.06, 0.06, 0.06], fruit);
        }
      }
    }
  },
  melon(c) {
    const { B, at, k, fruit, leaf, dark } = c;
    if (k === 0) return sprout(c, [0.11, 0.014, 0.08]);
    for (let i = 0; i < 2 + k; i += 1) B(at(0, 0.03, 0, rotY(i * 2.1 + 0.3), translate(0, 0, 0.14 + 0.05 * k)), [0.18 + 0.05 * k, 0.04, 0.17 + 0.04 * k], i % 2 ? leaf : dark);
    B(at(0, 0.025, 0, rotY(-0.5)), [0.035, 0.035, 0.45 + 0.1 * k], dark);
    if (k === 2) B(at(0.08, 0.06, -0.08), [0.12, 0.1, 0.16], shade(fruit, 0.8));
    if (k === 3) {
      B(at(0.02, 0.15, 0.02, rotY(0.5)), [0.38, 0.3, 0.52], fruit);
      for (const x of [-0.12, 0, 0.12]) B(at(0.02, 0.15, 0.02, rotY(0.5), translate(x, 0, 0)), [0.035, 0.31, 0.53], shade(fruit, 0.66));
      B(at(0.02, 0.31, 0.02), [0.04, 0.06, 0.04], [0.42, 0.5, 0.24]);
    }
  },
  spike(c) {
    const { B, at, k, fruit, leaf, dark, p } = c;
    if (k === 0) return sprout(c, [0.03, 0.012, 0.09]);
    for (let i = 0; i < 4 + 2 * k; i += 1) {
      const a = i * 2.4, r = 0.03 + 0.05 * (i % 3) * k / 3;
      const h = (0.14 + 0.1 * k) * (0.8 + 0.4 * cellHash(i, p[0], p[2], 5));
      const tilt = (i % 3 - 1) * 0.18;
      const m = at(Math.cos(a) * r, 0, Math.sin(a) * r, rotY(a), rotZ(tilt));
      B(chain(m, translate(0, h / 2, 0)), [0.018, h, 0.018], i % 2 ? leaf : dark);
      if (k >= 2) B(chain(m, translate(0, h + 0.05, 0)), [0.035, 0.1 + 0.03 * k, 0.035], k === 3 ? fruit : mix(fruit, leaf, 0.6));
    }
  },
  leafy(c) {
    const { B, at, k, fruit, leaf, dark } = c;
    if (k === 0) return sprout(c, [0.06, 0.014, 0.08]);
    const col = k === 3 ? fruit : leaf;
    for (let i = 0; i < 4 + 2 * k; i += 1) {
      const a = i * 2.4, len = 0.12 + 0.06 * k;
      B(at(0, 0.01, 0, rotY(a), rotX(-(1.0 - 0.1 * (i % 3))), translate(0, len / 2, 0)), [0.12 + 0.03 * k, len, 0.022], i % 2 ? col : shade(col, 0.82));
    }
    if (k >= 2) B(at(0, 0.03, 0), [0.1, 0.06, 0.1], dark);
  },
  sprouts(c) {
    const { B, at, ring, k, fruit, leaf, dark } = c;
    if (k === 0) return sprout(c);
    const h = 0.18 + 0.2 * k;
    B(at(0, h / 2, 0), [0.055, h, 0.055], mix(leaf, [0.8, 0.8, 0.7], 0.3));
    ring(3 + k, 0.12 + 0.05 * k, 0.12, 0.7, h - 0.02, leaf);
    if (k >= 2) {
      for (let i = 0; i < 2 + 2 * k; i += 1) {
        const a = i * 2.4, y = 0.08 + (i / (2 + 2 * k)) * (h - 0.15);
        B(at(Math.cos(a) * 0.05, y, Math.sin(a) * 0.05), [0.065, 0.065, 0.065], k === 3 ? fruit : dark);
      }
    }
  },
  bell(c) {
    const { B, at, k, fruit, leaf, dark } = c;
    if (k === 0) return sprout(c, [0.025, 0.012, 0.08]);
    for (let i = 0; i < 1 + k; i += 1) {
      const a = i * 2.3 + 0.4, h = 0.1 + 0.07 * k;
      const x = Math.cos(a) * 0.07, z = Math.sin(a) * 0.07;
      B(at(x, h / 2, z), [0.018, h, 0.018], dark);
      B(at(x * 1.3, 0.05 + 0.02 * k, z * 1.3, rotY(-a), rotZ(0.2)), [0.03, 0.1 + 0.04 * k, 0.012], leaf);
      if (k >= 2) {
        const tip = at(x, h, z, rotY(-a), rotZ(-0.9), translate(0, 0.04, 0));
        B(tip, [0.014, 0.08, 0.014], dark);
        if (k === 3) {
          B(chain(tip, translate(0, 0.04, 0), rotZ(-0.6), translate(0, -0.06, 0)), [0.07, 0.09, 0.07], fruit);
          B(chain(tip, translate(0, 0.04, 0), rotZ(-0.6), translate(0, -0.01, 0)), [0.03, 0.03, 0.03], [0.36, 0.7, 0.34]);
        }
      }
    }
  },
  cushion(c) {
    const { B, at, k, fruit, leaf, dark, p } = c;
    if (k === 0) return sprout(c, [0.05, 0.012, 0.04]);
    const r = 0.08 + 0.06 * k;
    for (let i = 0; i < 5 + 4 * k; i += 1) {
      const a = i * 2.39, rr = r * Math.sqrt((i + 0.5) / (5 + 4 * k));
      const h = (0.05 + 0.035 * k) * (1 - rr / (r * 1.6)) * (0.8 + 0.4 * cellHash(i, p[2], p[0], 6));
      B(at(Math.cos(a) * rr, h / 2, Math.sin(a) * rr), [0.07, h, 0.07], i % 2 ? leaf : dark);
      if (k === 3 && i % 2 === 0) B(at(Math.cos(a) * rr, h + 0.012, Math.sin(a) * rr), [0.035, 0.025, 0.035], fruit);
    }
  },
  tree(c) {
    const { B, at, look, k, fruit, leaf } = c;
    const bark = look.bark;
    const crown = (y, w, h, col) => B(at(0, y, 0), [w, h, w], col);
    if (k === 0) {
      B(at(0, 0.24, 0), [0.04, 0.48, 0.04], bark);
      B(at(0.12, 0.25, 0.1), [0.025, 0.5, 0.025], WOOD);                     // Stützpfahl
      for (let i = 0; i < 4; i += 1) B(at(0, 0.4 + 0.04 * i, 0, rotY(i * 1.6), rotX(-0.7), translate(0, 0.06, 0)), [0.09, 0.12, 0.02], i % 2 ? leaf : shade(leaf, 0.85));
      return;
    }
    const trunk = k === 1 ? 0.85 : 1.25;
    const tw = k === 1 ? 0.08 : 0.15;
    B(at(0, trunk / 2, 0), [tw, trunk, tw], bark);
    B(at(0, 0.04, 0), [tw * 1.6, 0.08, tw * 1.6], shade(bark, 0.85));
    if (k === 1) {
      B(at(0.12, 0.7, 0, rotZ(-0.7)), [0.035, 0.3, 0.035], bark);
      crown(trunk + 0.12, 0.5, 0.42, leaf);
      for (const [x, z] of [[0.24, 0], [-0.2, 0.08], [0, -0.22]]) B(at(x, trunk + 0.02, z), [0.24, 0.22, 0.24], shade(leaf, 0.86));
      return;
    }
    B(at(0.18, 1.05, 0.05, rotZ(-0.75)), [0.07, 0.5, 0.07], bark);
    B(at(-0.16, 1.1, -0.06, rotZ(0.7)), [0.07, 0.45, 0.07], bark);
    crown(trunk + 0.42, 0.92, 0.72, leaf);
    crown(trunk + 0.86, 0.6, 0.36, shade(leaf, 1.08));
    for (const [x, z, s] of [[0.42, 0.05, 0.5], [-0.42, -0.05, 0.5], [0.04, 0.42, 0.48], [-0.04, -0.42, 0.48]]) {
      B(at(x, trunk + 0.3, z), [s, s * 0.9, s], shade(leaf, 0.84));
    }
    if (k === 3) {
      const spots = [[0.5, 0.2, 0.18], [-0.5, 0.12, -0.2], [0.2, 0.05, 0.52], [-0.18, 0.25, -0.5], [0.47, 0.4, -0.12],
        [-0.46, 0.45, 0.15], [0.12, 0.58, 0.47], [-0.1, 0.62, -0.46], [0.34, 0.7, 0.3], [-0.32, 0.12, 0.38], [0.36, 0.0, -0.4], [0, 1.05, 0.31]];
      for (const [x, y, z] of spots) {
        const at2 = (dx, dy, dz) => at(x + dx, trunk + y + dy, z + dz);
        if (look.shape === 'pair') {
          B(at2(0, 0.04, 0), [0.015, 0.09, 0.015], [0.36, 0.5, 0.2]);
          B(at2(-0.045, -0.03, 0), [0.075, 0.075, 0.075], fruit);
          B(at2(0.045, -0.04, 0.02), [0.075, 0.075, 0.075], shade(fruit, 0.9));
        } else if (look.shape === 'long') {
          B(at2(0, -0.04, 0), [0.11, 0.15, 0.11], fruit);
          B(at2(0, 0.06, 0), [0.07, 0.07, 0.07], shade(fruit, 0.94));
        } else {
          B(at2(0, -0.03, 0), [0.14, 0.13, 0.14], fruit);
          B(at2(0.03, 0.02, 0.06), [0.04, 0.04, 0.02], shade(fruit, 1.25));
        }
      }
    }
  },
  glimmerbush(c) {
    const { B, G, at, k, fruit, leaf, dark } = c;
    if (k === 0) { sprout(c); G(at(0, 0.1, 0), [0.03, 0.03, 0.03], fruit, 0.6); return; }
    const r = 0.07 + 0.05 * k;
    for (let i = 0; i < 3 + 2 * k; i += 1) {
      const a = i * 2.39, h = 0.06 + 0.07 * k * ((i % 3) / 2 + 0.4);
      B(at(Math.cos(a) * r, h, Math.sin(a) * r, rotY(a), rotZ(0.3)), [0.1 + 0.03 * k, 0.12, 0.04], i % 2 ? leaf : dark);
    }
    B(at(0, 0.05 * k, 0), [0.05, 0.1 * k, 0.05], dark);
    const n = k === 3 ? 9 : k === 2 ? 4 : 2;
    for (let i = 0; i < n; i += 1) {
      const a = i * 2.2 + 0.5, rr = 0.1 + 0.08 * (i % 2);
      const s = k === 3 ? 0.075 : 0.04;
      G(at(Math.cos(a) * rr, 0.12 + 0.07 * (i % 3) + 0.03 * k, Math.sin(a) * rr, rotY(a), rotX(0.6155), rotZ(Math.PI / 4)), [s, s, s], k === 3 ? fruit : mix(fruit, leaf, 0.5), k === 3 ? 1 : 0.5);
    }
    if (k === 3) G(at(0, 0.42, 0, rotY(0.7)), [0.035, 0.12, 0.035], [1, 0.95, 0.8], 1);
  },
  star(c) {
    const { B, G, at, k, fruit, leaf, dark } = c;
    if (k === 0) { sprout(c, [0.03, 0.012, 0.1]); G(at(0, 0.09, 0), [0.025, 0.025, 0.025], fruit, 0.6); return; }
    const h = 0.14 + 0.14 * k;
    B(at(0, h / 2, 0), [0.03, h, 0.03], dark);
    for (let i = 0; i < 3 + k; i += 1) B(at(0, 0.01, 0, rotY(i * 1.9), rotX(-0.4), translate(0, 0.08 + 0.05 * k, 0)), [0.035, 0.16 + 0.1 * k, 0.015], leaf);
    if (k === 1) G(at(0, h + 0.02, 0), [0.04, 0.06, 0.04], mix(fruit, leaf, 0.4), 0.5);
    if (k === 2) G(at(0, h + 0.05, 0), [0.07, 0.12, 0.07], mix(fruit, leaf, 0.4), 0.5);
    if (k === 3) {
      for (let i = 0; i < 5; i += 1) G(at(0, h + 0.03, 0, rotY(i * Math.PI * 2 / 5), rotX(-0.35), translate(0, 0, 0.12)), [0.07, 0.025, 0.24], fruit, 1);
      G(at(0, h + 0.06, 0), [0.07, 0.07, 0.07], [1, 1, 0.92], 1);
    }
  },
  moon(c) {
    const { B, G, at, k, fruit, leaf, dark } = c;
    if (k === 0) { sprout(c); G(at(0, 0.11, 0), [0.025, 0.025, 0.025], fruit, 0.6); return; }
    for (let i = 0; i < 3 + 2 * k; i += 1) {
      const a = i * 2.4, len = 0.12 + 0.07 * k;
      const m = at(0, 0.01, 0, rotY(a), rotX(-(0.55 + 0.12 * (i % 3))));
      B(chain(m, translate(0, len / 2, 0)), [0.08 + 0.02 * k, len, 0.02], i % 2 ? leaf : dark);
      if (k >= 2 && i % 2 === 0) {
        const tip = chain(m, translate(0, len, 0));
        if (k === 3) {
          G(chain(tip, translate(0.03, 0.03, 0)), [0.03, 0.1, 0.03], fruit, 1);
          G(chain(tip, translate(-0.02, 0.07, 0)), [0.07, 0.03, 0.03], fruit, 1);
        } else G(tip, [0.035, 0.035, 0.035], fruit, 0.5);
      }
    }
    if (k === 1) G(at(0, 0.12, 0), [0.03, 0.03, 0.03], fruit, 0.5);
  },
});
/** kleiner fester Zufall aus ganzen Zahlen (0…1) */
const cellHash = (x, y, z, k = 0) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647) ^ Math.imul(k + 1, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Teile einer Pflanze auf dem Feld (Fuß in der Mitte der Feldoberkante). Siehe Kopfkommentar. */
export function cropParts(prop) {
  const p = prop?.pos;
  if (!point3(p)) return [];
  const look = lookOf(prop.id);
  const stage = clamp(Math.round(Number(prop.stage) || 0), 0, 3);
  const dead = !!prop.dead;
  const fruit = cropColor(prop.id);
  const turn = Math.floor(cellHash(p[0], p[1], p[2]) * 4) * (Math.PI / 2) + (cellHash(p[0], p[1], p[2], 1) - 0.5) * 0.5;
  let base = chain(translate(p[0] + 0.5, p[1] + 1, p[2] + 0.5), rotY(turn));
  if (dead) base = chain(base, rotZ(0.55), scale(1, 0.72, 1));                     // tot: geknickt und eingesunken
  const parts = [];
  const tint = (c) => (dead ? mix(c, GREY_DEAD, 0.85) : c);
  const B = (m, size, color) => parts.push({ m: chain(base, m, scale(size[0], size[1], size[2])), color: tint(color), glow: 0 });
  const at = (x, y, z, ...more) => chain(translate(x, y, z), ...more);
  const leaf = look.leaf;
  const dark = shade(leaf, 0.78);
  const k = stage;                                  // 1 Jungpflanze, 2 groß, 3 reif
  // Blätterkranz: n Blätter der Länge len, um tilt nach außen geneigt, auf Höhe y
  const ring = (n, len, wide, tilt, y = 0, color = leaf, off = 0) => {
    for (let i = 0; i < n; i += 1) {
      const a = off + (i / n) * Math.PI * 2;
      B(at(0, y, 0, rotY(a), rotX(-tilt), translate(0, len / 2, 0)), [wide, len, 0.025], i % 2 ? color : shade(color, 0.86));
    }
  };
  // 7F: eigene Wuchsformen der angehängten Arten (alle Stufen), leuchtende Teile mit G (tot ohne Leuchten)
  const form7 = FORMS_7F[look.form];
  if (form7) {
    const G = (m, size, color, glow = 0.9) => parts.push({ m: chain(base, m, scale(size[0], size[1], size[2])), color: tint(color), glow: dead ? 0 : glow });
    form7({ B, G, at, ring, look, k, fruit, leaf, dark, p });
    return parts;
  }

  if (stage === 0) {
    // Keim: je Wuchsform erkennbar, aber klein
    const thin = ['grain', 'corn', 'leek'].includes(look.form);
    if (thin) {
      for (const [x, z, h] of [[-0.05, 0, 0.13], [0.04, 0.03, 0.1], [0, -0.05, 0.08]]) B(at(x, h / 2, z), [0.022, h, 0.022], leaf);
    } else {
      B(at(0, 0.04, 0), [0.025, 0.08, 0.025], dark);
      const w = look.form === 'root' ? [0.04, 0.012, 0.11] : look.form === 'vine' || look.form === 'sunflower' ? [0.11, 0.014, 0.08] : [0.08, 0.014, 0.06];
      B(at(0.05, 0.085, 0, rotZ(-0.35)), w, leaf);
      B(at(-0.05, 0.085, 0, rotZ(0.35)), w, shade(leaf, 0.9));
    }
    return parts;
  }

  switch (look.form) {
    case 'root': {
      const stem = look.stem || leaf;
      ring(3 + 2 * k, 0.16 + 0.11 * k, 0.05, 0.3, 0, stem);
      ring(3 + k, 0.1 + 0.08 * k, 0.09, 0.55, 0.1 + 0.04 * k, leaf, 0.4);
      if (k === 3) {
        B(at(0, 0.03, 0), [0.17, 0.09, 0.17], fruit);
        B(at(0, 0.075, 0), [0.12, 0.03, 0.12], shade(fruit, 1.15));
      }
      break;
    }
    case 'rosette': {
      ring(4 + k, 0.12 + 0.05 * k, 0.14 + 0.05 * k, 1.05, 0, leaf);
      if (k >= 2) B(at(0, 0.08 * k, 0), [0.14 * k, 0.12 * k, 0.14 * k], shade(leaf, 1.08));
      if (k === 3) { B(at(0, 0.18, 0), [0.38, 0.3, 0.38], fruit); B(at(0, 0.34, 0), [0.26, 0.05, 0.26], shade(fruit, 1.12)); }
      break;
    }
    case 'tuft': {
      for (let i = 0; i < 4 + 2 * k; i += 1) {
        const a = i * 2.4, r = 0.05 + 0.04 * (i % 3);
        B(at(Math.cos(a) * r, 0.03, Math.sin(a) * r, rotY(a), rotX(-0.9), translate(0, 0.05 + 0.02 * k, 0)), [0.07, 0.1 + 0.04 * k, 0.02], i % 2 ? leaf : dark);
      }
      if (k === 3) B(at(0, 0.07, 0), [0.24, 0.1, 0.24], fruit);
      break;
    }
    case 'head': {
      ring(5, 0.12 + 0.09 * k, 0.18 + 0.06 * k, 1.2, 0, leaf);
      if (k >= 2) B(at(0, 0.1, 0), [0.2, 0.18, 0.2], shade(leaf, 1.1));
      if (k === 3) {
        B(at(0, 0.21, 0), [0.46, 0.4, 0.46], fruit);
        B(at(0, 0.21, 0), [0.48, 0.05, 0.12], shade(fruit, 0.82));
        B(at(0, 0.21, 0), [0.12, 0.05, 0.48], shade(fruit, 0.82));
      }
      break;
    }
    case 'kale': {
      const h = 0.2 + 0.18 * k;
      B(at(0, h / 2, 0), [0.05, h, 0.05], dark);
      const c = k === 3 ? fruit : leaf;
      for (let i = 0; i < 3 + k; i += 1) {
        const a = i * 1.9;
        B(at(0, 0.08 + i * h / (4 + k), 0, rotY(a), rotX(-0.45), translate(0, 0.1 + 0.04 * k, 0)), [0.16, 0.2 + 0.05 * k, 0.03], i % 2 ? c : shade(c, 0.85));
        if (k >= 2) B(at(0, 0.08 + i * h / (4 + k), 0, rotY(a), rotX(-0.45), translate(0, 0.2 + 0.09 * k, 0)), [0.2, 0.05, 0.05], shade(c, 1.15));
      }
      break;
    }
    case 'bush': {
      const r = 0.1 + 0.05 * k;
      for (let i = 0; i < 4 + 2 * k; i += 1) {
        const a = i * 2.39, h = 0.06 + (i % 3) * 0.06 * k;
        B(at(Math.cos(a) * r, h, Math.sin(a) * r, rotY(a)), [0.13 + 0.03 * k, 0.1 + 0.03 * k, 0.13], i % 2 ? leaf : dark);
      }
      if (k === 3) {
        for (const [x, z] of [[0.08, 0.06], [-0.1, -0.02], [0.02, -0.12]]) {
          B(at(x, 0.42, z), [0.07, 0.04, 0.07], look.bloom || [1, 1, 1]);
          B(at(x, 0.445, z), [0.03, 0.02, 0.03], [0.98, 0.84, 0.3]);
        }
        for (const [x, z] of [[0.22, 0.12], [-0.2, 0.18], [0.12, -0.24]]) B(at(x, 0.04, z), [0.14, 0.1, 0.12], fruit);
      }
      break;
    }
    case 'berry': {
      for (let i = 0; i < 3 + k; i += 1) {
        const a = i * 2.1;
        B(at(0, 0.02, 0, rotY(a), rotX(-1.0), translate(0, 0.09 + 0.03 * k, 0)), [0.13, 0.16 + 0.04 * k, 0.02], i % 2 ? leaf : dark);
      }
      if (k >= 2) B(at(0.12, 0.16, 0.05), [0.05, 0.02, 0.05], [1, 1, 1]);
      if (k === 3) {
        for (const [x, z] of [[0.2, 0.05], [-0.16, 0.14], [0.04, -0.21], [-0.1, -0.12]]) {
          B(at(x, 0.05, z), [0.09, 0.1, 0.09], fruit);
          B(at(x, 0.105, z), [0.05, 0.02, 0.05], dark);
        }
      }
      break;
    }
    case 'herb': {
      for (let i = 0; i < 2 + k; i += 1) {
        const x = (i % 2 ? 1 : -1) * 0.07 * (i > 1 ? 1.6 : 1), z = (i % 3 - 1) * 0.08, h = 0.14 + 0.09 * k;
        B(at(x, h / 2, z), [0.025, h, 0.025], dark);
        for (let j = 1; j <= 1 + k; j += 1) B(at(x, h * j / (2 + k), z, rotY(j * 1.57)), [0.16, 0.02, 0.07], k === 3 ? fruit : leaf);
        if (k === 3) B(at(x, h + 0.04, z), [0.04, 0.09, 0.04], look.bloom || fruit);
      }
      break;
    }
    case 'flower': {
      const h = 0.12 + 0.1 * k;
      B(at(0, h / 2, 0), [0.03, h, 0.03], dark);
      ring(4, 0.08 + 0.03 * k, 0.07, 1.0, 0.02, leaf);
      if (k >= 2) B(at(0, h, 0), [0.07, 0.07, 0.07], shade(leaf, 1.1));
      if (k === 3) {
        for (let i = 0; i < 4; i += 1) B(at(0, h + 0.03, 0, rotY(i * Math.PI / 4)), [0.26, 0.04, 0.09], fruit);
        B(at(0, h + 0.05, 0), [0.1, 0.05, 0.1], shade(fruit, 0.72));
      }
      break;
    }
    case 'sunflower': {
      const h = [0, 0.36, 0.8, 1.35][k];
      B(at(0, h / 2, 0), [0.06, h, 0.06], dark);
      for (let i = 0; i < 1 + k; i += 1) B(at(0, h * (0.25 + 0.2 * i), 0, rotY(i * 2.2), translate(0, 0, 0.12)), [0.22, 0.03, 0.2], leaf);
      if (k === 3) {
        const head = at(0, h + 0.05, 0.05, rotX(-0.35));
        B(chain(head, translate(0, 0, 0.02)), [0.46, 0.46, 0.06], fruit);
        B(chain(head, rotZ(Math.PI / 4), translate(0, 0, 0.022)), [0.4, 0.4, 0.06], shade(fruit, 0.92));
        B(chain(head, translate(0, 0, 0.055)), [0.24, 0.24, 0.05], [0.4, 0.26, 0.12]);
        B(chain(head, translate(0, 0, -0.02)), [0.3, 0.3, 0.04], dark);
      } else if (k === 2) B(at(0, h + 0.04, 0), [0.14, 0.1, 0.14], leaf);
      break;
    }
    case 'stake': {
      B(at(0.14, 0.5, 0.12), [0.04, 1.0, 0.04], [0.6, 0.44, 0.26]);
      const h = 0.25 + 0.22 * k;
      B(at(0, h / 2, 0), [0.04, h, 0.04], dark);
      for (let i = 0; i < 2 + 2 * k; i += 1) B(at(0, 0.08 + i * h / (2 + 2 * k), 0, rotY(i * 2.3), translate(0, 0, 0.09)), [0.16, 0.03, 0.14], i % 2 ? leaf : dark);
      if (k === 3) for (const [x, y, z] of [[0.1, 0.3, -0.06], [-0.09, 0.45, 0.07], [0.05, 0.62, 0.1], [-0.07, 0.2, -0.1]]) B(at(x, y, z), [0.13, 0.12, 0.13], fruit);
      break;
    }
    case 'corn': {
      const h = [0, 0.45, 0.95, 1.5][k];
      B(at(0, h / 2, 0), [0.07, h, 0.07], leaf);
      for (let i = 0; i < 2 + k; i += 1) B(at(0, h * (0.2 + 0.22 * i), 0, rotY(i * 2.5), rotX(-0.9), translate(0, 0.16 + 0.04 * k, 0)), [0.07, 0.34 + 0.06 * k, 0.02], i % 2 ? leaf : dark);
      if (k === 3) {
        B(at(0.06, h * 0.55, 0, rotZ(-0.3)), [0.11, 0.28, 0.11], fruit);
        B(at(0.06, h * 0.55 - 0.04, 0.02, rotZ(-0.3)), [0.12, 0.2, 0.08], leaf);
        for (let i = 0; i < 3; i += 1) B(at(0, h + 0.08, 0, rotY(i), rotZ(0.4)), [0.02, 0.18, 0.02], [0.78, 0.62, 0.3]);
      }
      break;
    }
    case 'grain': {
      const h = [0, 0.26, 0.52, 0.78][k];
      const c = k === 3 ? mix(leaf, fruit, 0.8) : leaf;
      for (let i = 0; i < 9; i += 1) {
        const x = ((i % 3) - 1) * 0.22 + (cellHash(i, p[0], p[2]) - 0.5) * 0.08, z = (Math.floor(i / 3) - 1) * 0.22 + (cellHash(p[2], i, p[0]) - 0.5) * 0.08;
        const hh = h * (0.85 + 0.3 * cellHash(i, p[2], p[0], 2));
        B(at(x, hh / 2, z, rotZ((i % 3 - 1) * 0.06)), [0.025, hh, 0.025], c);
        if (k === 3) B(at(x, hh + 0.06, z), [0.05, 0.14, 0.05], fruit);
      }
      break;
    }
    case 'vine': {
      for (let i = 0; i < 2 + k; i += 1) B(at(0, 0.04 + 0.02 * (i % 2), 0, rotY(i * 1.9), translate(0, 0, 0.12 + 0.05 * k)), [0.2 + 0.05 * k, 0.04, 0.2 + 0.04 * k], i % 2 ? leaf : dark);
      B(at(0, 0.03, 0, rotY(0.6)), [0.04, 0.04, 0.5 + 0.1 * k], dark);
      if (k === 2) B(at(0.1, 0.09, -0.1), [0.08, 0.06, 0.08], [1, 0.84, 0.24]);
      if (k === 3) {
        B(at(-0.04, 0.18, 0.04), [0.52, 0.36, 0.52], fruit);
        for (const [x, z, sx, sz] of [[0, 0.04, 0.53, 0.06], [-0.04, 0, 0.06, 0.53]]) B(at(x - 0.04, 0.18, z + 0.0), [sx, 0.34, sz], shade(fruit, 0.84));
        B(at(-0.04, 0.4, 0.04), [0.05, 0.1, 0.05], [0.4, 0.5, 0.24]);
      }
      break;
    }
    case 'leek': {
      for (const x of [-0.18, 0, 0.18]) {
        const h = 0.08 + 0.07 * k;
        B(at(x, h / 2, 0), [0.05 + 0.025 * k, h, 0.05 + 0.025 * k], k === 3 ? fruit : mix(fruit, leaf, 0.5));
        B(at(x, h + 0.1 * k, 0, rotZ(0.25)), [0.06, 0.2 * k, 0.02], leaf);
        B(at(x, h + 0.09 * k, 0, rotZ(-0.3)), [0.06, 0.18 * k, 0.02], shade(leaf, 0.85));
      }
      break;
    }
    default: {
      const h = 0.1 + 0.1 * k;
      B(at(0, h / 2, 0), [0.035, h, 0.035], dark);
      ring(2 + k, 0.08 + 0.04 * k, 0.08, 0.9, h * 0.4, leaf);
      if (k === 3) B(at(0, h + 0.04, 0), [0.1, 0.1, 0.1], fruit);
    }
  }
  return parts;
}

/** Gegossenes Feld: dunkle, leicht bläuliche Schicht knapp über der Oberkante (durchscheinend). Trockene Felder: nichts. */
export function fieldParts(prop) {
  const p = prop?.pos;
  if (!point3(p) || !prop.wet) return [];
  return [{ m: chain(translate(p[0] + 0.5, p[1] + 1.003, p[2] + 0.5), scale(1, 0.004, 1)), color: [0.1, 0.08, 0.1], glow: 0, alpha: 0.5 }];
}

const FEED_STRAW = Object.freeze([0.82, 0.68, 0.34]);
/** Futter im Trog (H18): dünne Lage mit Holz am Rand, halb hoch, voll mit Haube. Halme liegen quer darauf, für jeden Trog etwas anders. */
export function feedParts(prop) {
  const p = prop?.pos, k = Math.max(0, Math.min(3, prop?.level | 0));
  if (!point3(p) || !k) return [];
  const [w, d, high] = [[0, 0, 0], [0.56, 0.5, 0.02], [0.74, 0.74, 0.07], [0.76, 0.76, 0.13]][k];
  const at = (x, y, z, ...more) => chain(translate(p[0] + 0.5 + x, p[1] + 1 + y, p[2] + 0.5 + z), ...more);
  const parts = [{ m: at(0, high / 2, 0, scale(w, high, d)), color: [...FEED_STRAW], glow: 0 }];
  if (k === 3) parts.push({ m: at(0, high + 0.03, 0, scale(0.5, 0.06, 0.5)), color: shade(FEED_STRAW, 1.08), glow: 0 });
  for (let i = 0; i < 3 + 3 * k; i += 1) {
    const a = cellHash(i, p[0], p[2]), b = cellHash(p[2], i, p[0]), top = high + (k === 3 && Math.max(Math.abs(a - 0.5) * w, Math.abs(b - 0.5) * d) < 0.22 ? 0.06 : 0);
    parts.push({ m: at((a - 0.5) * (w - 0.2), top + 0.008, (b - 0.5) * (d - 0.2), rotY(a * 7 + i), scale(0.26, 0.016, 0.035)), color: shade(FEED_STRAW, i % 2 ? 1.18 : 0.78), glow: 0 });
  }
  return parts;
}

const PRODUCT = Object.freeze({ chicken: 'item.egg', goat: 'item.milk.goat', cow: 'item.milk.cow', sheep: 'item.wool' });
const PRODUCT_COLOR = Object.freeze({ chicken: [0.98, 0.93, 0.82], goat: [0.98, 0.98, 0.95], cow: [0.98, 0.98, 0.95], sheep: [0.96, 0.92, 0.82] });
const SIGN = [1, 0.8, 0.28];

/** Zeichen über einem Tier oder einer Station: goldener Stein mit innerem Punkt, wippt und dreht sich langsam, Hof leuchtet. */
function signParts(x, y, z, inner, time) {
  const bob = 0.05 * Math.sin(time * 2.4);
  const g = chain(translate(x, y + bob, z), rotY(time * 0.9));
  const gem = (s, color, more = {}) => ({ m: chain(g, rotX(0.6155), rotZ(Math.PI / 4), scale(s, s, s)), color, glow: 1, ...more });
  return [
    gem(0.2, SIGN),
    { m: chain(g, translate(0, 0, 0), scale(0.11, 0.11, 0.22)), color: inner, glow: 1 },
    { m: chain(translate(x, y - 0.2 + bob, z), scale(0.04, 0.16, 0.04)), color: SIGN, glow: 1 },
    gem(0.4, SIGN, { alpha: 0.18, add: true }),
  ];
}

/** Maße und Farben der vier Tierarten (Fußpunkt auf dem Boden, vorn −Z). */
const ANIMAL_LOOK = Object.freeze({
  chicken: { h: 0.62, body: [0.97, 0.95, 0.9] },
  goat: { h: 1.15, body: [0.86, 0.78, 0.66] },
  cow: { h: 1.5, body: [0.95, 0.94, 0.91] },
  sheep: { h: 1.15, body: [0.96, 0.94, 0.87] },
});
/** Art eines Tiers aus 'animal.<art>' (unbekannt: null). */
export const animalKind = (id) => {
  const k = typeof id === 'string' && id.startsWith('animal.') ? id.slice(7) : null;
  return k && ANIMAL_LOOK[k] ? k : null;
};

/** Teile eines Tiers. walk 0…1 (Laufen), phase treibt die Beine, time das Nicken im Stand und das Zeichen. */
export function animalParts(prop, { walk = 0, phase = 0, time = 0 } = {}) {
  const p = prop?.pos;
  if (!point3(p)) return [];
  const kind = animalKind(prop.id);
  const mood = clamp(Number(prop.mood ?? 3), 0, 5);
  const seed = cellHash(Math.round(p[0] * 4), Math.round(p[2] * 4), kind ? kind.length : 0);
  const w = clamp(walk, 0, 1);
  const swing = Math.sin(phase) * 0.55 * w;
  const bob = Math.abs(Math.sin(phase)) * 0.035 * w;
  // Nicken im Stand: kurze Pickbewegungen (Huhn) bzw. ruhiges Grasen; fröhliche Tiere hüpfen ab und zu, traurige lassen den Kopf hängen
  const t = time + seed * 20;
  const graze = kind === 'chicken' ? Math.max(0, Math.sin(t * 3.1)) ** 6 * 0.9 : Math.max(0, Math.sin(t * 0.7)) ** 4 * 0.55;
  const nod = (1 - w) * graze + (mood <= 1 ? 0.25 : 0);
  const hop = mood >= 4 ? (1 - w) * Math.max(0, Math.sin(t * 1.3)) ** 12 * 0.08 : 0;
  const root = chain(translate(p[0], p[1] + bob + hop, p[2]), rotY(Number(prop.yaw) || 0));
  const parts = [];
  const box = (m, size, color) => parts.push({ m: chain(root, m, scale(size[0], size[1], size[2])), color, glow: 0 });
  const at = (x, y, z, ...more) => chain(translate(x, y, z), ...more);
  const leg = (x, y, z, a, size, color) => box(at(x, y, z, rotX(a), translate(0, -size[1] / 2, 0)), size, color);
  const EYE = [0.08, 0.07, 0.09];
  const look = ANIMAL_LOOK[kind] || { h: 0.9, body: [0.82, 0.76, 0.66] };
  const head = (x, y, z) => chain(translate(x, y, z), rotX(-nod));

  if (kind === 'chicken') {
    const legC = [0.95, 0.66, 0.2];
    leg(-0.07, 0.2, 0, swing, [0.04, 0.2, 0.04], legC);
    leg(0.07, 0.2, 0, -swing, [0.04, 0.2, 0.04], legC);
    for (const sx of [-1, 1]) box(at(sx * 0.07, 0.01, -0.04), [0.07, 0.02, 0.1], legC);
    box(at(0, 0.32, 0.02), [0.3, 0.24, 0.38], look.body);
    box(at(0, 0.42, 0.22, rotX(0.5)), [0.18, 0.18, 0.08], shade(look.body, 0.9));
    for (const sx of [-1, 1]) box(at(sx * 0.16, 0.33, 0.04), [0.03, 0.14, 0.22], shade(look.body, 0.88));
    const h = head(0, 0.42, -0.14);
    box(chain(h, translate(0, 0.1, -0.04)), [0.17, 0.2, 0.17], look.body);
    box(chain(h, translate(0, 0.08, -0.16)), [0.06, 0.05, 0.08], [0.98, 0.7, 0.2]);
    box(chain(h, translate(0, 0.22, -0.04)), [0.04, 0.08, 0.12], [0.88, 0.18, 0.18]);
    box(chain(h, translate(0, 0.02, -0.13)), [0.04, 0.06, 0.03], [0.88, 0.18, 0.18]);
    for (const sx of [-1, 1]) box(chain(h, translate(sx * 0.087, 0.13, -0.08)), [0.01, 0.035, 0.035], EYE);
  } else if (kind === 'goat' || kind === 'sheep' || kind === 'cow') {
    const cow = kind === 'cow', sheep = kind === 'sheep';
    const s = cow ? 1.25 : 1;
    const legH = (sheep ? 0.36 : 0.44) * s, bodyY = legH + (cow ? 0.3 : 0.2) * s;
    const legC = sheep ? [0.28, 0.25, 0.24] : cow ? shade(look.body, 0.92) : shade(look.body, 0.8);
    const lx = (cow ? 0.2 : 0.13), lz = (cow ? 0.36 : 0.24) * s;
    leg(-lx, legH, -lz, swing, [0.1 * s, legH, 0.1 * s], legC);
    leg(lx, legH, -lz, -swing, [0.1 * s, legH, 0.1 * s], legC);
    leg(-lx, legH, lz, -swing, [0.1 * s, legH, 0.1 * s], legC);
    leg(lx, legH, lz, swing, [0.1 * s, legH, 0.1 * s], legC);
    if (cow) for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(at(sx * lx, 0.02, sz * lz), [0.13, 0.05, 0.13], [0.24, 0.2, 0.18]);
    const body = sheep ? [0.56, 0.5, 0.78] : cow ? [0.62, 0.6, 1.12] : [0.38, 0.38, 0.72];
    box(at(0, bodyY, 0), body, look.body);
    if (sheep) {
      for (const [x, y, z] of [[0, 0.24, -0.22], [0, 0.26, 0.16], [-0.27, 0.06, 0], [0.27, 0.06, 0], [0, 0.04, 0.38]]) box(at(x, bodyY + y, z), [x ? 0.08 : 0.42, 0.12, x ? 0.5 : 0.3], shade(look.body, 1.03));
    }
    if (cow) {
      const SPOT = [0.16, 0.14, 0.14];
      box(at(0.312, bodyY + 0.06, -0.12), [0.01, 0.3, 0.36], SPOT);
      box(at(-0.312, bodyY - 0.04, 0.22), [0.01, 0.26, 0.3], SPOT);
      box(at(0.1, bodyY + 0.302, 0.3), [0.28, 0.01, 0.26], SPOT);
      box(at(0, bodyY - 0.33, 0.28), [0.2, 0.1, 0.2], [0.96, 0.7, 0.72]);
    }
    if (kind === 'goat') box(at(0, bodyY + 0.2, 0), [0.1, 0.03, 0.62], shade(look.body, 0.72));
    // Schwanz
    box(at(0, bodyY + (sheep ? 0.05 : 0.12), body[2] / 2 + 0.03, rotX(cow ? -0.25 : 0.7)), [0.06, cow ? 0.42 : 0.14, 0.05], sheep ? look.body : shade(look.body, 0.8));
    // Hals und Kopf
    const neckY = bodyY + (cow ? 0.16 : 0.2), headZ = -body[2] / 2 - (cow ? 0.12 : 0.08);
    box(at(0, neckY, headZ + 0.08), [cow ? 0.3 : 0.18, cow ? 0.32 : 0.28, 0.2], sheep ? shade(look.body, 0.95) : look.body);
    const h = head(0, neckY + 0.1, headZ);
    const hs = cow ? [0.36, 0.36, 0.38] : sheep ? [0.24, 0.26, 0.28] : [0.22, 0.24, 0.32];
    const faceC = sheep ? [0.3, 0.27, 0.25] : look.body;
    box(chain(h, translate(0, 0.04, -hs[2] / 2)), hs, faceC);
    if (cow) {
      box(chain(h, translate(0, -0.06, -hs[2] - 0.02)), [0.3, 0.16, 0.08], [0.94, 0.68, 0.7]);
      for (const sx of [-1, 1]) box(chain(h, translate(sx * 0.07, -0.05, -hs[2] - 0.065)), [0.04, 0.04, 0.01], [0.4, 0.24, 0.26]);
      for (const sx of [-1, 1]) box(chain(h, translate(sx * 0.2, 0.24, -0.12), rotZ(-sx * 0.5)), [0.05, 0.14, 0.05], [0.96, 0.92, 0.8]);
    }
    if (sheep) box(chain(h, translate(0, 0.18, -0.12)), [0.28, 0.1, 0.2], look.body);
    if (kind === 'goat') {
      for (const sx of [-1, 1]) box(chain(h, translate(sx * 0.06, 0.22, -0.06), rotX(0.6)), [0.04, 0.18, 0.04], [0.6, 0.58, 0.54]);
      box(chain(h, translate(0, -0.13, -0.24)), [0.06, 0.12, 0.05], shade(look.body, 0.7));
    }
    // Ohren seitlich, Augen vorn mit hellem Glanz
    for (const sx of [-1, 1]) box(chain(h, translate(sx * (hs[0] / 2 + 0.06), 0.1, -0.1), rotZ(sx * (0.3 + nod * 0.4))), [0.12, 0.04, 0.07], sheep ? faceC : shade(look.body, 0.85));
    for (const sx of [-1, 1]) {
      box(chain(h, translate(sx * (hs[0] / 2 - 0.05), 0.1, -hs[2] - 0.005)), [0.045, 0.05, 0.01], EYE);
      box(chain(h, translate(sx * (hs[0] / 2 - 0.04), 0.115, -hs[2] - 0.011)), [0.015, 0.015, 0.005], [1, 1, 1]);
    }
  } else {
    // unbekanntes Tier: freundlicher neutraler Vierbeiner
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) leg(sx * 0.12, 0.3, sz * 0.2, sx * sz > 0 ? swing : -swing, [0.08, 0.3, 0.08], shade(look.body, 0.8));
    box(at(0, 0.45, 0), [0.34, 0.3, 0.6], look.body);
    const h = head(0, 0.62, -0.34);
    box(chain(h, translate(0, 0.04, -0.1)), [0.24, 0.22, 0.24], look.body);
    for (const sx of [-1, 1]) box(chain(h, translate(sx * 0.07, 0.08, -0.225)), [0.04, 0.04, 0.01], EYE);
  }
  if (prop.ready) {
    const item = kind ? itemDef(PRODUCT[kind]) : null;
    parts.push(...signParts(p[0], p[1] + look.h + 0.3, p[2], item?.color ? rgb01(item.color) : PRODUCT_COLOR[kind] || [1, 1, 1], time));
  }
  return parts;
}

/** Arbeit an einer Station: in Arbeit steigen sanfte Dampfwölkchen auf, fertig steht ein Zeichen darüber. */
export function jobParts(prop, { time = 0 } = {}) {
  const p = prop?.pos;
  if (!point3(p)) return [];
  const x = p[0] + 0.5, y = p[1] + 1, z = p[2] + 0.5;
  if (prop.ready) return signParts(x, y + 0.55, z, [1, 1, 1], time);
  const parts = [];
  for (let k = 0; k < 3; k += 1) {
    const rise = ((time * 0.3 + k / 3) % 1 + 1) % 1;
    const s = 0.08 + rise * 0.14;
    parts.push({ m: chain(translate(x + Math.sin(time + k * 2) * 0.12, y + 0.05 + rise * 0.8, z + Math.cos(time * 0.8 + k) * 0.1), rotY(k + time * 0.4), scale(s, s, s)), color: [0.96, 0.96, 0.94], glow: 0.4, alpha: 0.55 * Math.sin(Math.PI * rise) });
  }
  return parts;
}

/** Schatten über einem freien Beet (5F-Schatten): durchscheinende Silhouette, schwebt knapp über dem Boden und wendet sich der
 *  Kamera zu. Alle Teile haben alpha < 1 und landen in der Kastenlage im Durchscheinend-Durchgang (mit Tiefentest, ohne Tiefe
 *  zu schreiben), die Augen zuletzt. */
function shadowParts(prop, time, eye) {
  if (!point3(prop.pos)) return [];
  const [x, y, z] = prop.pos;
  const phase = time * 1.8 + x * 0.41 + z * 0.63;
  const cx = x + 0.5 + Math.sin(phase * 0.73) * 0.16;
  const cz = z + 0.5 + Math.cos(phase * 0.91) * 0.14;
  const yaw = eye ? Math.atan2(eye[0] - cx, eye[2] - cz) : 0;
  const root = chain(translate(cx, y + 1.45 + Math.sin(phase) * 0.11, cz), rotY(yaw));   // Rumpf bleibt über der Bodenkante y + 1
  const box = (dx, dy, dz, w, h, d, color, glow, alpha) => ({
    m: chain(root, translate(dx, dy, dz), scale(w, h, d)), color, glow, alpha,
  });
  const body = [0.09, 0.065, 0.16];
  const eyes = [0.65, 0.47, 0.87];
  return [
    box(0, 0, 0, 0.58, 0.57, 0.43, body, 0.22, 0.83),
    box(0, 0.28, 0, 0.43, 0.28, 0.35, body, 0.24, 0.89),
    box(-0.25, -0.07, 0.02, 0.22, 0.31, 0.29, body, 0.14, 0.5),
    box(0.25, -0.07, -0.02, 0.22, 0.31, 0.29, body, 0.14, 0.5),
    box(-0.12, 0.22, 0.225, 0.055, 0.065, 0.018, eyes, 0.65, 0.85),
    box(0.12, 0.22, 0.225, 0.055, 0.065, 0.018, eyes, 0.65, 0.85),
  ];
}

// ---------- 7K · Gefahr und Kampf: Waffen in der Hand, Wesen und Wächter (technik.md 16.8) ----------
const WEAPON_WOOD = [0.6, 0.44, 0.27];
/** Waffe in der rechten Hand (Armraum der Figur). color ist die Farbe des Gegenstands (Metall, Holz oder Glimmer). */
function weaponParts(hand, kind, color, box) {
  if (kind === 'staff') {
    const grip = chain(hand, translate(0, -0.66, -0.04), rotX(-0.35));
    box(chain(grip, translate(0, 0.12, 0)), [0.06, 1.5, 0.06], color);
    box(chain(grip, translate(0, 0.88, 0)), [0.11, 0.12, 0.11], shade(color, 0.8));
    box(chain(grip, translate(0, 0.96, 0)), [0.07, 0.05, 0.07], [0.98, 0.9, 0.62], 0.4);
    return;
  }
  if (kind === 'sword') {
    const grip = chain(hand, translate(0, -0.68, -0.04), rotX(-1.15));
    box(chain(grip, translate(0, 0, 0.06)), [0.05, 0.05, 0.16], WEAPON_WOOD);
    box(chain(grip, translate(0, 0, -0.03)), [0.2, 0.045, 0.045], shade(color, 0.85));
    box(chain(grip, translate(0, 0, -0.36)), [0.065, 0.022, 0.6], color);
    box(chain(grip, translate(0, 0.012, -0.36)), [0.02, 0.01, 0.56], shade(color, 1.25));
    return;
  }
  if (kind === 'sling') {
    const grip = chain(hand, translate(0, -0.7, -0.06), rotX(-0.5));
    box(chain(grip, translate(0, 0, 0)), [0.05, 0.2, 0.05], color);
    for (const sx of [-1, 1]) box(chain(grip, translate(sx * 0.05, 0.14, 0), rotZ(-sx * 0.45)), [0.035, 0.14, 0.035], color);
    box(chain(grip, translate(0, 0.2, 0)), [0.15, 0.02, 0.02], CREAM);
    return;
  }
  // Glimmerlaterne: Rahmen mit leuchtendem Kern am Bügel
  const body = chain(hand, translate(0, -0.86, -0.04));
  box(chain(body, translate(0, 0.18, 0)), [0.03, 0.12, 0.03], shade(color, 0.6));
  box(body, [0.2, 0.24, 0.2], shade(color, 0.55));
  box(chain(body, translate(0, 0, 0)), [0.16, 0.2, 0.21], [1, 0.92, 0.7], 1);
  box(chain(body, translate(0, 0, 0)), [0.21, 0.2, 0.16], [1, 0.92, 0.7], 1);
  box(chain(body, translate(0, 0.13, 0)), [0.22, 0.03, 0.22], shade(color, 0.7));
  box(chain(body, translate(0, -0.13, 0)), [0.22, 0.03, 0.22], shade(color, 0.7));
}

const idSeed = (id) => { let h = 7; const t = String(id ?? ''); for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 1000; return h / 1000 * 6.283; };
const SHADOW_BODY = [0.12, 0.09, 0.2];
const SHADOW_EYE = [0.74, 0.6, 0.98];
const DOT = [0.08, 0.07, 0.09];

/** Ein Wesen aus creatureProps (sim/creatures.js). Front bei yaw = 0 nach −Z; Schatten wenden sich der Kamera zu. */
export function creatureParts(prop, { time = 0, eye = null } = {}) {
  const p = prop?.pos;
  if (!point3(p)) return [];
  const type = prop.type;
  const seed = idSeed(prop.id);
  const flash = Number.isFinite(prop.hurt) && prop.hurt < 0.4 ? 1 - prop.hurt / 0.4 : 0;
  const tint = (c) => (flash ? mix(c, [1, 1, 1], 0.55 * flash) : c);
  const lift = Number(prop.lift) || 0;
  const moving = clamp(Number(prop.moving) || 0, 0, 1);
  let yaw = Number(prop.yaw) || 0;
  if (type === 'schatten' && point3(eye)) yaw = Math.atan2(-(eye[0] - p[0]), -(eye[2] - p[2]));
  const t = time + seed;
  const parts = [];
  let bob = 0;
  if (type === 'schatten') bob = Math.sin(t * 1.8) * 0.1;
  else if (type === 'moosling') bob = Math.abs(Math.sin(t * 9)) * 0.12 * moving;
  else if (type === 'nebelfalter' || type === 'boeenspatz') bob = Math.sin(t * 2.2) * 0.15;
  const root = chain(translate(p[0], p[1] + lift + bob, p[2]), rotY(yaw));
  const at = (x, y, z, ...more) => chain(root, translate(x, y, z), ...more);
  const box = (m, size, color, glow = 0, alpha = 1, add = false) => {
    const part = { m: chain(m, scale(size[0], size[1], size[2])), color: tint(color), glow: Math.max(glow, flash * 0.6) };
    if (alpha < 1) part.alpha = alpha;
    if (add) part.add = true;
    parts.push(part);
  };
  const eyesAt = (x, y, z, w, h, color = DOT, shine = true) => {
    for (const sx of [-1, 1]) {
      box(at(sx * x, y, z), [w, h, 0.02], color);
      if (shine) box(at(sx * x + 0.012, y + h * 0.22, z - 0.011), [w * 0.35, h * 0.3, 0.01], [1, 1, 1], 0.6);
    }
  };
  const blink = (t % 4.3) < 0.14 ? 0.2 : 1;

  if (type === 'schatten') {
    // verirrtes Licht der Moorwächterin: weiche, dunkle Gestalt mit einem warmen Kern und großen Lavendelaugen
    box(at(0, 0.45, 0), [0.62, 0.6, 0.5], SHADOW_BODY, 0.22, 0.82);
    box(at(0, 0.82, 0), [0.46, 0.28, 0.4], SHADOW_BODY, 0.24, 0.88);
    for (const sx of [-1, 1]) box(at(sx * 0.33, 0.36 + Math.sin(t * 2 + sx) * 0.04, 0.02), [0.2, 0.3, 0.28], SHADOW_BODY, 0.14, 0.5);
    box(at(0, 0.1 + Math.sin(t * 2.4) * 0.04, 0.05), [0.32, 0.22, 0.28], SHADOW_BODY, 0.12, 0.42);
    box(at(0, 0.52, 0), [0.2, 0.2, 0.2], [0.78, 0.66, 1], 1, 0.5, true);
    for (const sx of [-1, 1]) {
      box(at(sx * 0.12, 0.66, -0.262), [0.11, 0.13 * blink, 0.02], SHADOW_EYE, 0.95, 0.95);
      box(at(sx * 0.12 + 0.025, 0.69, -0.274), [0.035, 0.035 * blink, 0.01], [1, 1, 1], 1, 0.95);
    }
    return parts;
  }
  if (type === 'moosling') {
    const MOSS = [0.36, 0.58, 0.27], DARK = [0.26, 0.44, 0.2], LEAF = [0.58, 0.84, 0.36];
    box(at(0, 0.25, 0), [0.46, 0.42, 0.44], MOSS, 0.12);
    box(at(0.12, 0.4, 0.1), [0.2, 0.1, 0.22], DARK, 0.1);
    box(at(-0.15, 0.2, 0.15), [0.16, 0.16, 0.16], DARK, 0.1);
    for (const sx of [-1, 1]) box(at(sx * 0.12, 0.03, -0.05), [0.13, 0.06, 0.15], DARK);
    box(at(0, 0.52, 0), [0.04, 0.12, 0.04], DARK);
    for (const sx of [-1, 1]) box(at(sx * 0.07, 0.6, 0, rotZ(sx * 0.5)), [0.13, 0.04, 0.08], LEAF, 0.2);
    eyesAt(0.1, 0.3, -0.225, 0.06, 0.08 * blink);
    for (const sx of [-1, 1]) box(at(sx * 0.17, 0.22, -0.224), [0.06, 0.03, 0.01], [0.96, 0.62, 0.6]);
    return parts;
  }
  if (type === 'dornigel') {
    const FUR = [0.5, 0.33, 0.24], SPIKE = [0.8, 0.68, 0.5], FACE = [0.84, 0.72, 0.58];
    const step = Math.sin(t * 14) * 0.5 * moving;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(at(sx * 0.15, 0.05, sz * 0.18, rotX(sx * sz > 0 ? step : -step)), [0.08, 0.1, 0.08], shade(FUR, 0.6));
    box(at(0, 0.24, 0.04), [0.46, 0.34, 0.58], FUR, 0.08);
    for (let i = 0; i < 3; i++) for (let j = -1; j <= 1; j++) {
      box(at(j * 0.14, 0.42 - Math.abs(j) * 0.04, 0.2 - i * 0.17, rotX(0.5 + i * 0.15), rotZ(-j * 0.35)), [0.07, 0.17, 0.07], SPIKE, 0.06);
    }
    box(at(0, 0.18, -0.3), [0.2, 0.15, 0.16], FACE, 0.08);
    box(at(0, 0.19, -0.39), [0.06, 0.05, 0.03], DOT);
    eyesAt(0.09, 0.27, -0.272, 0.045, 0.05 * blink);
    return parts;
  }
  if (type === 'nebelkroete') {
    const SKIN = [0.56, 0.68, 0.74], BELLY = [0.88, 0.92, 0.86];
    box(at(0, 0.18, 0), [0.56, 0.3, 0.5], SKIN, 0.1);
    box(at(0, 0.32, -0.08), [0.46, 0.14, 0.34], SKIN, 0.1);
    for (const sx of [-1, 1]) {
      box(at(sx * 0.14, 0.42, -0.15), [0.14, 0.14, 0.14], SKIN, 0.1);
      box(at(sx * 0.14, 0.43, -0.226), [0.1, 0.1, 0.02], BELLY, 0.3);
      box(at(sx * 0.14, 0.43 - (1 - blink) * 0.02, -0.238), [0.05, 0.065 * blink, 0.01], DOT);
      box(at(sx * 0.28, 0.08, 0.12), [0.14, 0.12, 0.26], shade(SKIN, 0.85));
      box(at(sx * 0.19, 0.05, -0.2), [0.07, 0.1, 0.07], shade(SKIN, 0.85));
    }
    box(at(0, 0.12, -0.254), [0.4, 0.16, 0.02], BELLY, 0.15);
    box(at(0, 0.25, -0.254), [0.28, 0.02, 0.01], shade(SKIN, 0.45));
    box(at(0, 0.03, 0), [0.8, 0.06, 0.7], [0.86, 0.9, 0.96], 0.3, 0.28);
    return parts;
  }
  if (type === 'steinkaefer') {
    const SHELL = [0.52, 0.52, 0.56], DARK = [0.34, 0.34, 0.38], SPOT = [0.5, 0.88, 0.8];
    const step = Math.sin(t * 12) * 0.4 * moving;
    for (const sz of [-0.25, 0, 0.25]) for (const sx of [-1, 1]) box(at(sx * 0.42, 0.1, sz, rotZ(sx * (0.35 + (sz === 0 ? step : -step)))), [0.2, 0.05, 0.05], DARK);
    box(at(0, 0.18, 0.05), [0.78, 0.08, 0.84], DARK);
    box(at(0, 0.33, 0.05), [0.72, 0.3, 0.78], SHELL, 0.06);
    box(at(0, 0.33, 0.05), [0.02, 0.31, 0.79], DARK);
    for (const [x, z] of [[-0.18, -0.12], [0.18, -0.12], [-0.2, 0.22], [0.2, 0.22]]) box(at(x, 0.485, z), [0.12, 0.02, 0.12], SPOT, 0.9);
    box(at(0, 0.22, -0.42), [0.36, 0.22, 0.2], DARK, 0.05);
    for (const sx of [-1, 1]) box(at(sx * 0.08, 0.4, -0.52, rotX(0.6)), [0.03, 0.2, 0.03], DARK);
    eyesAt(0.1, 0.26, -0.522, 0.05, 0.05 * blink, [0.1, 0.12, 0.12]);
    return parts;
  }
  if (type === 'nebelfalter') {
    const BODY = [0.6, 0.56, 0.72], WING = [0.88, 0.84, 0.98], SPOT = [0.78, 0.68, 1];
    const a = Math.sin(t * 11) * 0.6 + 0.2;
    box(at(0, 0.25, 0), [0.12, 0.12, 0.42], BODY, 0.2);
    box(at(0, 0.28, -0.25), [0.14, 0.14, 0.12], BODY, 0.2);
    eyesAt(0.05, 0.3, -0.312, 0.035, 0.04, DOT, false);
    for (const sx of [-1, 1]) {
      const hinge = chain(at(sx * 0.06, 0.28, -0.02), rotZ(sx * a));
      box(chain(hinge, translate(sx * 0.27, 0, -0.04)), [0.5, 0.02, 0.36], WING, 0.35, 0.88);
      box(chain(hinge, translate(sx * 0.22, 0, 0.2)), [0.36, 0.02, 0.24], WING, 0.35, 0.88);
      box(chain(hinge, translate(sx * 0.3, 0.015, -0.04)), [0.12, 0.02, 0.1], SPOT, 0.9);
      box(at(sx * 0.05, 0.38, -0.34, rotX(-0.7), rotZ(sx * 0.3)), [0.02, 0.18, 0.02], BODY);
    }
    return parts;
  }
  if (type === 'boeenspatz') {
    const WHITE = [0.9, 0.93, 0.98], BLUE = [0.52, 0.68, 0.9], BEAK = [0.98, 0.78, 0.3];
    const a = Math.sin(t * 14) * 0.7;
    box(at(0, 0.2, 0), [0.24, 0.22, 0.34], WHITE, 0.15);
    box(at(0, 0.31, 0.03), [0.22, 0.04, 0.3], BLUE, 0.1);
    box(at(0, 0.32, -0.17), [0.18, 0.17, 0.17], WHITE, 0.15);
    box(at(0, 0.3, -0.28), [0.06, 0.05, 0.07], BEAK, 0.2);
    for (const sx of [-1, 1]) {
      box(at(sx * 0.091, 0.35, -0.2), [0.01, 0.04, 0.04], DOT);
      box(chain(at(sx * 0.12, 0.26, 0), rotZ(sx * a), translate(sx * 0.16, 0, 0)), [0.3, 0.03, 0.18], BLUE, 0.1);
    }
    box(at(0, 0.24, 0.22, rotX(-0.4)), [0.12, 0.03, 0.18], BLUE, 0.1);
    return parts;
  }
  return [];
}

const isRgb = (c) => Array.isArray(c) && c.length === 3 && c.every(Number.isFinite);
const isLook = (l) => !!l && isRgb(l.body) && isRgb(l.accent) && isRgb(l.glow) && Number.isFinite(l.height) && l.height > 0;

/** Wächterfigur aus guardianProps (sim/encounters.js): steht an der Marke des Begegnungsschritts. */
/**
 * Stand der Wächterfigur: up 0 (liegt, schläft) bis 1 (steht), sit gesenkter Rumpf in Blöcken, open Augen, arms Heben der Arme, glow Kern.
 * Ohne pose gilt der Stand des Spiels (friedlich sitzend oder stehend), mit pose { kind, age, prev } die Bewegung einer Szene (technik.md 17.5).
 */
function guardianStand(prop, time) {
  const peaceful = !!prop.peaceful, pose = prop.pose ?? null;
  const base = { sit: peaceful ? 0.55 : 0, open: peaceful ? 0.35 : 1, arms: 0, glow: 1, tilt: 0, shake: 0, heart: 0 };
  if (!prop.scene) return guardianLive(prop, base, time);
  if (!pose) return prop.scene ? { ...base, sit: 0, open: 1 } : base;
  const asleep = { sit: 0.92, open: 0, arms: -0.35, glow: 0.12, tilt: 0.34, shake: 0 }, calm = { sit: 0.55, open: 0.45, arms: -0.25, glow: 0.85, tilt: 0.05, shake: 0 };
  const stand = { sit: 0, open: 1, arms: 0, glow: 1, tilt: 0, shake: 0 }, tall = { sit: -0.16, open: 1, arms: 0.85, glow: 1, tilt: -0.1, shake: 0 };
  const of = { schlafen: asleep, erwachen: stand, aufrichten: tall, beruhigen: calm }, age = Math.max(0, pose.age ?? 0);
  const from = of[pose.prev] ?? (pose.kind === 'erwachen' || pose.kind === 'schlafen' ? asleep : stand);
  const goal = pose.kind === 'sprechen' ? { ...(of[pose.prev] ?? stand), arms: (of[pose.prev] ?? stand).arms * 0.5 } : of[pose.kind] ?? stand;
  const k = smooth(age / (poseDef(pose.kind)?.settle ?? 1)), out = {};
  for (const key of Object.keys(goal)) out[key] = from[key] + (goal[key] - from[key]) * k;
  if (pose.kind === 'erwachen') out.shake = 0.05 * Math.sin(age * 41) * Math.max(0, 1 - age / 2.2);         // Erde rieselt herab, er zittert sich frei
  if (pose.kind === 'aufrichten') out.arms += 0.06 * Math.sin(time * 2.2) * k;
  return out;
}

/** Im Spiel: Phase des Kampfs (W2) oder Handlung im Rätsel (G10). age Sekunden seit Beginn der Phase oder der Verneigung. heart 0…1: Das Licht liegt frei. */
function guardianLive(prop, base, time) {
  const age = Number(prop.age) || 0, dur = Math.max(0.1, (Number(prop.dur) || 0) / 20);
  if (prop.phase === 'warn') {
    const down = smooth((age - dur + 0.18) / 0.18);
    return { ...base, arms: smooth(age / 0.6) * (1 - 1.3 * down), glow: 0.3, tilt: -0.16 * smooth(age / 0.6) * (1 - down) + 0.3 * down, sit: 0.2 * down, live: true };
  }
  if (prop.phase === 'offen') {
    const k = smooth(age / 0.25) * smooth((dur - age) / 0.25);
    return { ...base, arms: -0.3, glow: 0.75 + 0.25 * Math.sin(time * 9), tilt: 0.12 * k, sit: 0.12 * k, heart: k, live: true };
  }
  if (prop.phase) return { ...base, glow: 0.3 };
  if (prop.calm) {
    const n = clamp((Number(prop.calm.n) || 0) / 6, 0, 1), bow = Number.isFinite(prop.calm.at) ? smooth(age / 0.7) : 0;
    return { ...base, open: 0.35 + 0.5 * n * (1 - bow), glow: 0.4 + 0.6 * n, tilt: 0.75 * bow, heart: 0.5 * n };
  }
  return base;
}

/** Gefahrenflächen am Boden (W2): in der Warnung ein Rand, der pocht, und eine Füllung, die bis zum Einschlag wächst; danach kurz der Einschlag selbst. */
function zoneParts(prop, look, time) {
  const parts = [], zones = Array.isArray(prop.zones) ? prop.zones : [], age = Number(prop.age) || 0;
  const warn = prop.phase === 'warn', k = clamp(age / Math.max(0.1, (Number(prop.dur) || 0) / 20), 0, 1), after = prop.phase === 'offen' ? age / 0.7 : -1;
  if (!zones.length || (!warn && !(after >= 0 && after < 1))) return parts;
  const box = (m, size, color, glow, alpha = 1) => parts.push({ m: chain(m, scale(size[0], size[1], size[2])), color, glow, ...(alpha < 1 ? { alpha } : {}) });
  const accent = rgb01(look.accent), body = rgb01(look.body), light = rgb01(look.glow), RED = [1, 0.46, 0.34];
  const beat = warn ? 0.6 + 0.4 * Math.sin(age * (7 + 16 * k * k)) : 0, fade = 1 - Math.max(0, after), ghost = prop.id === 'moorwaechterin', wind = prop.id === 'sturmwaechter';
  for (const z of zones) {
    const y = z.at[1] + 0.05;
    if (z.kind === 'bahn') {
      const base = chain(translate(z.at[0], y, z.at[2]), rotY(Math.atan2(-z.dir[0], -z.dir[1])));
      if (warn) {
        for (const sx of [-1, 1]) box(chain(base, translate(sx * z.b, 0, -z.l / 2)), [0.12, 0.05, z.l], RED, 0.5 + 0.5 * beat, 0.95);
        box(chain(base, translate(0, 0, -z.l)), [z.b * 2 + 0.12, 0.05, 0.12], RED, 0.5 + 0.5 * beat, 0.95);
        box(chain(base, translate(0, -0.02, -z.l / 2)), [z.b * 2, 0.03, z.l], RED, 0.35, 0.22);
        box(chain(base, translate(0, -0.01, -z.l * k / 2)), [z.b * 2, 0.03, Math.max(0.05, z.l * k)], RED, 0.45, 0.3);
      } else box(chain(base, translate(0, 0.62, -z.l * smooth(after)), rotX(-after * 9)), [1.5, 1.3, 1.3], body, 0.1);     // der Fels rollt durch die Bahn
      continue;
    }
    const ring = (rad, n, size, color, glow, alpha, lift = 0) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; box(chain(translate(z.at[0] + Math.sin(a) * rad, y + lift, z.at[2] + Math.cos(a) * rad), rotY(a)), [size[0], size[1], size[2]], color, glow, alpha); } };
    const disc = (rad, color, alpha, lift) => { const n = Math.max(3, Math.round(rad * 3)), d = rad * 2 / n; for (let i = 0; i < n; i++) { const q = -rad + d * (i + 0.5); box(translate(z.at[0], y + lift, z.at[2] + q), [2 * Math.sqrt(Math.max(0, rad * rad - q * q)), 0.03, d], color, 0.4, alpha); } };
    if (warn) {
      const n = Math.round(z.r * 9);
      ring(z.r, n, [2 * Math.PI * z.r / n + 0.04, 0.05, 0.12], RED, 0.5 + 0.5 * beat, 0.95);
      disc(z.r, RED, 0.2, -0.02);
      if (k > 0.08) disc(z.r * k, RED, 0.28, -0.01);
      if (ghost) for (let i = 0; i < 5; i++) { const a = time * 1.6 + i * 1.257, q = z.r * (0.35 + 0.12 * i); box(translate(z.at[0] + Math.sin(a) * q, y + 0.5 + 0.25 * Math.sin(time * 3 + i * 2), z.at[2] + Math.cos(a) * q), [0.14, 0.14, 0.14], light, 1); }
      if (wind) for (let i = 0; i < 6; i++) { const a = time * 5 + i * 1.047; box(chain(translate(z.at[0] + Math.sin(a) * z.r * 0.8, y + 0.2 + 0.22 * i, z.at[2] + Math.cos(a) * z.r * 0.8), rotY(a)), [0.7, 0.06, 0.06], accent, 0.6, 0.7); }
    } else if (prop.id === 'schleusenwaechter') ring(z.r * (0.35 + 0.65 * smooth(after)), 26, [z.r * 0.25, 0.7 * fade + 0.08, 0.3], accent, 0.35, 0.75 * fade + 0.1, 0.3 * fade);   // eine Welle läuft nach außen
    else if (ghost) ring(z.r * 0.6, 8, [0.2, 0.2, 0.2], light, 1, fade * 0.9 + 0.05, after * 1.8);                                                                                // die Irrlichter steigen auf
    else if (wind) for (let i = 0; i < 4; i++) ring(z.r * (0.9 - i * 0.15), 7, [0.8, 0.07, 0.07], accent, 0.6, fade * 0.8 + 0.05, 0.3 + i * 0.5 + after);                         // eine Böe reißt hoch
    else for (const [rad, n] of [[z.r * 0.82, 11], [z.r * 0.4, 6]]) for (let i = 0; i < n; i++) {                                                                                 // Wurzeln stechen hoch und sinken zurück
      const a = (i / n) * Math.PI * 2 + rad, up = Math.sin(Math.min(1, after * 1.4) * Math.PI) * (0.7 + 0.4 * ((i * 7) % 3) / 2);
      if (up > 0.03) box(chain(translate(z.at[0] + Math.sin(a) * rad, y + up / 2, z.at[2] + Math.cos(a) * rad), rotY(a), rotX(0.25)), [0.16, up, 0.16], shade(body, 0.8), 0.05);
    }
  }
  return parts;
}

export function guardianParts(prop, { time = 0, eye = null } = {}) {
  const p = prop?.pos;
  if (!point3(p)) return [];
  const look = isLook(prop.look) ? prop.look : { body: [128, 128, 136], accent: [116, 178, 169], glow: [200, 240, 230], height: 2.8 };
  const body = rgb01(look.body), accent = rgb01(look.accent), st = guardianStand(prop, time), no = Number.isFinite(prop.no) && prop.no >= 0 && prop.no < 1 ? 1 - prop.no : 0;      // Kopfschütteln (G10): Sekunden seit der falschen Antwort
  const light = shade(rgb01(look.glow), (0.35 + 0.65 * st.glow) * (no ? 0.55 : 1));
  const s = look.height / 2.8;
  const { sit } = st, low = sit > 0.3, peaceful = !!prop.peaceful, talking = !!prop.speaking || prop.pose?.kind === 'sprechen';
  const yaw = Number.isFinite(prop.yaw) ? prop.yaw : point3(eye) ? Math.atan2(-(eye[0] - p[0]), -(eye[2] - p[2])) : 0;
  const breath = 1 + (st.open > 0 ? 0.025 : 0.04) * Math.sin(time * (st.open > 0 ? 1.3 : 0.8));
  const swing = clamp(Number(prop.swing) || 0, -1, 1);
  const root = chain(translate(p[0] + st.shake, p[1], p[2]), rotY(yaw), scale(s, s, s), rotX(-st.tilt * 0.5));
  const at = (x, y, z, ...more) => chain(root, translate(x, y, z), ...more);
  const parts = zoneParts(prop, look, time);
  const box = (m, size, color, glow = 0, alpha = 1) => {
    const part = { m: chain(m, scale(size[0], size[1], size[2])), color, glow };
    if (alpha < 1) part.alpha = alpha;
    parts.push(part);
  };
  const shakes = no ? rotY(Math.sin(prop.no * 19) * 0.75 * Math.min(1, no * 2)) : null, top = (x, y, z, ...more) => (shakes ? chain(root, shakes, translate(x, y, z), ...more) : at(x, y, z, ...more));
  const robe = prop.id === 'moorwaechterin';
  if (robe) {
    box(at(0, 0.55 - sit * 0.5, 0), [1.1, Math.max(0.3, 1.1 - sit), 0.9], shade(body, 0.85), 0.05);
  } else if (low) {
    for (const sx of [-1, 1]) box(at(sx * 0.3, 0.22, -0.25), [0.44, 0.4, 0.9], shade(body, 0.9), 0.05);
  } else {
    for (const sx of [-1, 1]) {
      const leg = at(sx * 0.3, 1.05 - sit, 0, rotX(sx * swing * 0.5));
      box(chain(leg, translate(0, -0.5 + sit * 0.5, 0)), [0.42, 1.0 - sit, 0.46], shade(body, 0.92), 0.05);
      box(chain(leg, translate(0, -0.99 + sit, -0.06)), [0.48, 0.12, 0.6], shade(body, 0.7), 0.05);
    }
  }
  box(at(0, 1.55 - sit, 0), [1.2, 1.1 * breath, 0.78], body, 0.06);
  box(at(0, 1.06 - sit, 0), [1.24, 0.14, 0.82], accent, 0.1);
  const heart = 0.3 + 0.32 * (st.heart ?? 0);
  box(at(0, 1.62 - sit, -0.395), [heart, heart, 0.03 + 0.1 * (st.heart ?? 0)], light, 0.95 * Math.max(0.15, st.glow));
  if (st.heart > 0.05) {
    box(at(0, 1.62 - sit, -0.42), [heart + 0.34, heart + 0.34, 0.02], light, 0.9, 0.35 * st.heart);
    // Die andere steht meist hinter ihm: Das freie Licht scheint durch bis auf den Rücken
    const back = robe ? 0.46 : 0.4;
    if (st.live) { box(at(0, 1.62 - sit, back), [heart, heart, 0.1 * st.heart], light, 0.95 * st.glow); box(at(0, 1.62 - sit, back + 0.03), [heart + 0.34, heart + 0.34, 0.02], light, 0.9, 0.35 * st.heart); }
  }
  for (const sx of [-1, 1]) {
    box(at(sx * 0.7, 2.06 - sit, 0), [0.42, 0.2, 0.6], accent, 0.1);
    const talk = talking ? -0.35 - 0.22 * Math.sin(time * 1.9 + sx) : 0;
    const arm = peaceful && !prop.pose ? at(sx * 0.78, 1.55 - sit, -0.2, rotX(-0.6))
      : prop.scene || st.live ? at(sx * 0.78, 2.0 - sit, 0, rotZ(sx * Math.max(0, st.arms) * 1.5), rotX(st.arms * -0.5 + talk - sx * swing * 0.4 + Math.sin(time * 0.9 + sx) * 0.05), translate(0, -0.45, 0))
        : at(sx * 0.78, 1.55 - sit, 0, rotX(Math.sin(time * 0.9 + sx) * 0.06));
    box(arm, [0.34, 1.0, 0.38], body, 0.06);
    box(chain(arm, translate(0, -0.6, 0)), [0.36, 0.26, 0.4], shade(body, 0.78), 0.05);
  }
  const nod = talking ? 0.05 * Math.sin(time * 3.4) : 0, eyes = Math.max(0.02, 0.1 * st.open);
  box(top(0, 2.42 - sit + nod * 0.4, -st.tilt * 0.3), [0.78, 0.66, 0.7], body, 0.06);
  for (const sx of [-1, 1]) box(top(sx * 0.18, 2.45 - sit + nod * 0.4, -0.356 - st.tilt * 0.3), [0.16, eyes, 0.02], st.open > 0.05 ? light : shade(body, 0.5), st.open > 0.05 ? 1 : 0);
  if (talking && !robe) box(top(0, 2.24 - sit + nod * 0.4, -0.356 - st.tilt * 0.3), [0.3, 0.03 + 0.07 * Math.abs(Math.sin(time * 9) * Math.sin(time * 3.7)), 0.02], light, 0.7);

  if (prop.id === 'wurzelwaechter') {
    box(top(0, 2.79 - sit, 0), [0.62, 0.1, 0.52], accent, 0.15);
    for (const sx of [-1, 1]) box(at(sx * 0.72, 2.18 - sit, 0), [0.36, 0.08, 0.5], accent, 0.15);
    for (const [x, z, r] of [[-0.6, -0.3, 0.5], [0.6, -0.3, -0.5], [-0.55, 0.35, -0.4], [0.55, 0.35, 0.4]]) box(at(x, 0.05, z, rotY(r)), [0.55, 0.1, 0.12], shade(body, 0.7));
  } else if (prop.id === 'schleusenwaechter') {
    for (const y of [1.3, 1.5, 1.85]) box(at(0, y - sit, -0.396), [0.9, 0.05, 0.01], accent, 0.4);
    box(top(0, 2.45 - sit + nod * 0.4, -0.352 - st.tilt * 0.3), [0.62, 0.16, 0.01], shade(accent, 0.6), 0.2);
  } else if (prop.id === 'steinwaechter') {
    box(top(0.15, 2.88 - sit, 0, rotZ(0.3)), [0.16, 0.38, 0.16], accent, 0.7);
    box(top(-0.12, 2.84 - sit, 0.1, rotZ(-0.35)), [0.12, 0.28, 0.12], accent, 0.7);
    box(at(-0.74, 2.3 - sit, 0.1, rotZ(-0.4)), [0.14, 0.32, 0.14], accent, 0.7);
  } else if (robe) {
    box(top(0, 2.52 - sit, 0.04), [0.92, 0.84, 0.84], shade(body, 0.8), 0.04);
    box(top(0, 2.42 - sit, -0.39), [0.6, 0.5, 0.02], [0.1, 0.08, 0.14]);
    for (const sx of [-1, 1]) box(top(sx * 0.18, 2.45 - sit, -0.41), [0.16, eyes, 0.02], light, st.open > 0.05 ? 1 : 0);
    box(at(0.86, 0.78 - sit, -0.3), [0.26, 0.32, 0.26], light, 1);
    box(at(0.86, 0.98 - sit, -0.3), [0.3, 0.05, 0.3], shade(body, 0.6));
  } else if (prop.id === 'sturmwaechter') {
    for (let k = 0; k < 5; k++) {
      const a = time * 0.6 + k * 1.2566;
      box(at(Math.cos(a) * 1.05, 1.3 + (k % 3) * 0.45 - sit, Math.sin(a) * 1.05), [0.5, 0.3, 0.42], accent, 0.25, 0.85);
    }
  }
  if (!peaceful && !prop.scene) {
    const n = Math.max(1, Number(prop.requiredHits) || 1), hits = Math.max(0, Number(prop.hits) || 0);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + time * 0.8;
      const lit = k < hits;
      box(at(Math.cos(a) * 0.55, 3.08 + Math.sin(time * 2 + k) * 0.05, Math.sin(a) * 0.55), [0.15, 0.15, 0.15], lit ? light : shade(body, 0.6), lit ? 1 : 0.15);
    }
  }
  return parts;
}

// ---------- 7F · Glimmerwesen (technik.md 16.4) ----------
/** Farben der drei Glimmerwesen: Fell oder Körper, Bauch und Gesicht, Leuchten. Unbekannte Art: Funkelfuchs. */
export const PET_LOOK = Object.freeze({
  'pet.fox': { body: [0.96, 0.56, 0.22], belly: [1, 0.93, 0.82], glow: [1, 0.86, 0.46], dark: [0.36, 0.2, 0.14], h: 0.62 },
  'pet.moth': { body: [0.72, 0.66, 0.96], belly: [1, 0.98, 0.96], glow: [0.62, 0.86, 1], dark: [0.24, 0.2, 0.4], h: 0.4 },
  'pet.hedgehog': { body: [0.46, 0.6, 0.3], belly: [0.98, 0.9, 0.76], glow: [0.5, 1, 0.86], dark: [0.3, 0.24, 0.16], h: 0.42 },
});
const BLUSH = [1, 0.58, 0.66];
const EYE_DARK = [0.08, 0.06, 0.1];

/**
 * Teile eines Glimmerwesens: prop = { id: 'pet.<art>', pos, yaw, mood, gift, wild, sleep, night }. walk 0…1 und phase treiben die
 * Beine (Fuchs, Igel) bzw. das Flattern, time das Atmen, Schwanzwedeln und Leuchten. Fußpunkt pos (fliegende Arten: Mitte des
 * Körpers), vorn −Z. Große Augen mit Glanz und rosige Wangen; wilde Wesen schimmern stärker und tragen Funken; gift setzt ein
 * Zeichen darüber, sleep schließt die Augen. Leuchtende Teile haben glow; nachts (night oder wild) schimmert der Körper
 * stärker und ein weicher additiver Hof (add, alpha) kommt dazu, am Tag fehlt der Hof.
 */
export function petParts(prop, { walk = 0, phase = 0, time = 0 } = {}) {
  const p = prop?.pos;
  if (!point3(p)) return [];
  const kind = PET_LOOK[prop.id] ? prop.id : 'pet.fox';
  const look = PET_LOOK[kind];
  const mood = clamp(Number(prop.mood ?? 3), 0, 5);
  const w = clamp(walk, 0, 1);
  const sleep = !!prop.sleep;
  const wild = !!prop.wild;
  const night = wild || !!prop.night;                                    // nachts schimmert das Wesen, der Hof nur dann
  const glowBase = wild ? 0.35 : night ? 0.28 : 0.12;
  const t = time + (p[0] * 0.37 + p[2] * 0.21);
  const hop = !sleep && mood >= 4 ? (1 - w) * Math.max(0, Math.sin(t * 1.7)) ** 10 * 0.09 : 0;
  const root = chain(translate(p[0], p[1] + hop, p[2]), rotY(Number(prop.yaw) || 0));
  const parts = [];
  const box = (m, size, color, glow = glowBase, more = {}) => parts.push({ m: chain(root, m, scale(size[0], size[1], size[2])), color, glow, ...more });
  const at = (x, y, z, ...more) => chain(translate(x, y, z), ...more);
  const swing = Math.sin(phase) * 0.6 * w;
  /** Augen mit Glanz (oder geschlossen), Wangen, an der Vorderseite eines Kopfs der halben Tiefe hz bei Abstand dx. */
  const face = (head, dx, y, hz, s = 1) => {
    for (const sx of [-1, 1]) {
      if (sleep) box(chain(head, translate(sx * dx, y, -hz - 0.004)), [0.055 * s, 0.014, 0.01], EYE_DARK, 0);
      else {
        box(chain(head, translate(sx * dx, y, -hz - 0.004)), [0.05 * s, 0.065 * s, 0.01], EYE_DARK, 0);
        box(chain(head, translate(sx * dx - 0.012 * s, y + 0.018 * s, -hz - 0.009)), [0.02 * s, 0.02 * s, 0.006], [1, 1, 1], 1);
      }
      box(chain(head, translate(sx * (dx + 0.04 * s), y - 0.045 * s, -hz - 0.004)), [0.035 * s, 0.018 * s, 0.008], BLUSH, 0.3);
    }
  };
  let top = look.h;
  if (kind === 'pet.fox') {
    const breathe = 1 + 0.03 * Math.sin(t * 2.2);
    for (const [sx, sz, s] of [[-1, -1, swing], [1, -1, -swing], [-1, 1, -swing], [1, 1, swing]]) {
      box(at(sx * 0.075, 0.14, sz * 0.12, rotX(s), translate(0, -0.07, 0)), [0.06, 0.14, 0.06], look.dark, 0.05);
    }
    box(at(0, 0.23, 0), [0.22, 0.17 * breathe, 0.34], look.body);
    box(at(0, 0.22, -0.16), [0.16, 0.13, 0.06], look.belly);
    // Funkelflecken auf dem Rücken: am Tag golden, nachts leuchtend
    for (const [x, z, s] of [[-0.05, -0.06, 0.05], [0.06, 0.04, 0.04], [-0.03, 0.12, 0.035]]) box(at(x, 0.315 * breathe, z, rotY(0.785)), [s, 0.012, s], look.glow, night ? 1 : 0.35);
    const head = at(0, 0.38, -0.19, rotX(sleep ? 0.35 : -0.05 * Math.sin(t * 0.9)));
    box(head, [0.25, 0.2, 0.2], look.body);
    box(chain(head, translate(0, -0.05, -0.12)), [0.11, 0.08, 0.08], look.belly);
    box(chain(head, translate(0, -0.03, -0.165)), [0.04, 0.03, 0.02], look.dark, 0);
    const droop = mood <= 1 ? 0.5 : 0;
    for (const sx of [-1, 1]) {
      const ear = chain(head, translate(sx * 0.075, 0.12, 0.01), rotZ(-sx * (0.15 + droop)));
      box(chain(ear, translate(0, 0.04, 0)), [0.075, 0.1, 0.045], look.body);
      box(chain(ear, translate(0, 0.1, 0)), [0.06, 0.04, 0.046], night ? look.glow : look.dark, night ? 0.9 : 0.05);
      box(chain(ear, translate(0, 0.035, -0.024)), [0.04, 0.06, 0.005], look.belly);
    }
    face(head, 0.065, 0.025, 0.1);
    const wag = Math.sin(t * (mood >= 3 ? 3.2 : 1.2)) * (sleep ? 0.1 : 0.45);
    const tail = at(0, 0.26, 0.16, rotY(wag), rotX(0.95));
    box(chain(tail, translate(0, 0, 0.15)), [0.13, 0.13, 0.3], look.body);
    box(chain(tail, translate(0, 0, 0.33)), [0.14, 0.14, 0.09], look.glow, 1);
    if (night) box(chain(tail, translate(0, 0, 0.33)), [0.28, 0.28, 0.26], look.glow, 1, { alpha: wild ? 0.26 : 0.16, add: true });
    top = 0.6;
  } else if (kind === 'pet.moth') {
    const flap = sleep ? 0.15 : Math.sin(t * (wild ? 10 : 8)) * 0.55 + 0.25;
    box(at(0, 0, 0.03), [0.1, 0.1, 0.22], look.body, glowBase + 0.2);
    box(at(0, 0.01, -0.09), [0.15, 0.12, 0.08], look.belly, glowBase + 0.1);
    const head = at(0, 0.03, -0.16);
    box(head, [0.14, 0.13, 0.1], look.body, glowBase + 0.2);
    face(head, 0.04, 0.01, 0.05, 0.75);
    for (const sx of [-1, 1]) {
      const ant = chain(head, translate(sx * 0.03, 0.06, -0.01), rotZ(-sx * 0.35), rotX(-0.4));
      box(chain(ant, translate(0, 0.07, 0)), [0.012, 0.14, 0.012], look.dark, 0.1);
      box(chain(ant, translate(0, 0.15, 0)), [0.035, 0.035, 0.035], look.glow, 1);
      // Flügel: vorn groß, hinten klein, schlagen um die Körperachse
      const wingF = at(sx * 0.04, 0.03, -0.03, rotZ(sx * flap), translate(sx * 0.15, 0, 0));
      box(wingF, [0.28, 0.014, 0.2], look.glow, 0.55, {});
      box(chain(wingF, translate(sx * 0.04, 0.009, 0.01)), [0.09, 0.006, 0.08], [1, 1, 1], 0.9);
      const wingH = at(sx * 0.04, 0.02, 0.08, rotZ(sx * flap * 0.8), translate(sx * 0.11, 0, 0));
      box(wingH, [0.2, 0.012, 0.15], shade(look.glow, 0.85), 0.45);
    }
    if (night) box(at(0, 0, 0), [0.42, 0.26, 0.42], look.glow, 1, { alpha: wild ? 0.2 : 0.1, add: true });
    top = 0.25;
  } else {
    const breathe = 1 + 0.04 * Math.sin(t * 2);
    for (const [sx, sz, s] of [[-1, -1, swing], [1, -1, -swing], [-1, 1, -swing], [1, 1, swing]]) {
      box(at(sx * 0.09, 0.05, sz * 0.1, rotX(s), translate(0, -0.03, 0)), [0.06, 0.06, 0.07], look.dark, 0.05);
    }
    box(at(0, 0.15, 0.02), [0.3, 0.2 * breathe, 0.34], look.belly, glowBase);
    // Moosrücken mit Stacheln, darauf winzige leuchtende Pilze
    box(at(0, 0.21, 0.05), [0.32, 0.18 * breathe, 0.32], look.body, glowBase);
    for (let i = 0; i < 9; i += 1) {
      const a = (i % 3 - 1) * 0.1, b = Math.floor(i / 3) * 0.1 - 0.03;
      box(at(a, 0.3 + 0.02 * (1 - Math.abs(i % 3 - 1)), b + 0.05, rotX(0.7)), [0.05, 0.1, 0.05], shade(look.body, i % 2 ? 0.8 : 1.1), glowBase);
    }
    for (const [x, z, s] of [[0.08, 0.1, 1], [-0.09, 0.0, 0.8], [0.02, 0.2, 0.7]]) {
      box(at(x, 0.36 + 0.02 * s, z), [0.025, 0.06 * s, 0.025], look.belly, 0.4);
      box(at(x, 0.4 + 0.03 * s, z), [0.08 * s, 0.035 * s, 0.08 * s], look.glow, 1);
    }
    const head = at(0, 0.15, -0.17, rotX(sleep ? 0.3 : 0.05 * Math.sin(t * 1.1)));
    box(head, [0.2, 0.16, 0.12], look.belly, glowBase);
    box(chain(head, translate(0, -0.02, -0.08)), [0.08, 0.07, 0.06], look.belly, glowBase);
    box(chain(head, translate(0, -0.01, -0.115)), [0.04, 0.03, 0.02], [0.86, 0.42, 0.5], 0.2);
    for (const sx of [-1, 1]) box(chain(head, translate(sx * 0.1, 0.07, 0.02)), [0.05, 0.05, 0.03], shade(look.belly, 0.85), glowBase);
    face(head, 0.05, 0.03, 0.06, 0.85);
    if (night) box(at(0, 0.38, 0.1), [0.3, 0.12, 0.3], look.glow, 1, { alpha: wild ? 0.2 : 0.1, add: true });
    top = 0.5;
  }
  if (wild) {
    // Funken, die langsam um das Wesen kreisen
    for (let i = 0; i < 4; i += 1) {
      const a = t * 1.3 + i * Math.PI / 2, y = top * 0.6 + 0.12 * Math.sin(t * 2 + i);
      parts.push({ m: chain(translate(p[0] + Math.cos(a) * 0.38, p[1] + y, p[2] + Math.sin(a) * 0.38), rotY(a), scale(0.04, 0.04, 0.04)), color: look.glow, glow: 1 });
    }
  }
  if (prop.gift) parts.push(...signParts(p[0], p[1] + top + 0.35, p[2], look.glow, time));
  return parts;
}

/** Teile eines Eintrags aus props (technik.md 11.9). motion = { walk, phase } für Tiere, eye = Kameraort für Schatten. Unbekannte Arten: keine Teile. */
export function propParts(prop, { time = 0, walk = 0, phase = 0, eye = null } = {}) {
  switch (prop?.kind) {
    case 'field': return fieldParts(prop);
    case 'crop': return cropParts(prop);
    case 'feed': return feedParts(prop);
    case 'animal': return animalParts(prop, { walk, phase, time });
    case 'job': return jobParts(prop, { time });
    case 'shadow': return shadowParts(prop, time, eye);
    case 'creature': return creatureParts(prop, { time, eye });
    case 'guardian': return guardianParts(prop, { time, eye });
    case 'pet': return petParts(prop, { walk, phase, time });          // 7F
    default: return sceneProp(prop?.kind) ? sceneParts(prop, { time, eye }) : [];   // Szenen (technik.md 17.6)
  }
}

/** Teile in Instanzdaten: je Teil 24 Zahlen (Matrix, Farbe und Deckkraft, Himmels- und lokales Licht 0…1, Leuchten, 0). */
export const INSTANCE_FLOATS = 24;
export function packParts(parts, light = 0xf0, out = null, at = 0) {
  const need = (at + parts.length) * INSTANCE_FLOATS;
  let buf = out;
  if (!buf || buf.length < need) { buf = new Float32Array(Math.max(need, (buf?.length || 0) * 2, 24 * 64)); if (out) buf.set(out.subarray(0, at * INSTANCE_FLOATS)); }
  const sky = (light >> 4) / 15, loc = (light & 15) / 15;
  let o = at * INSTANCE_FLOATS;
  for (const part of parts) {
    buf.set(part.m, o);
    buf[o + 16] = part.color[0]; buf[o + 17] = part.color[1]; buf[o + 18] = part.color[2]; buf[o + 19] = part.alpha ?? 1;
    buf[o + 20] = sky; buf[o + 21] = loc; buf[o + 22] = part.glow || 0; buf[o + 23] = 0;
    o += INSTANCE_FLOATS;
  }
  return buf;
}

// ---------- Zeichenschicht ----------
const VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
uniform mat4 uViewProj, uModel;
out vec3 vNor; out vec3 vWorld;
void main() {
  vec4 w = uModel * vec4(aPos, 1.0);
  vWorld = w.xyz;
  vNor = normalize(mat3(uModel) * aNor);
  gl_Position = uViewProj * w;
}`;
const FS = `#version 300 es
precision highp float;
in vec3 vNor; in vec3 vWorld;
uniform vec3 uColor, uFog, uEye, uAmb;
uniform float uGlow, uAlpha, uFogNear, uFogFar, uFogMax, uAdd;
uniform vec4 uLP[4];
uniform float uLS[4];
uniform int uLN;
out vec4 o;
const vec3 WARM = vec3(1.0, 0.84, 0.6);
void main() {
  vec3 n = normalize(vNor);
  float shade = 0.62 + 0.38 * max(dot(n, normalize(vec3(0.35, 1.0, 0.55))), 0.0) + 0.08 * n.y;
  vec3 light = uAmb;
  for (int i = 0; i < 4; i++) {
    if (i >= uLN) break;
    vec3 d = uLP[i].xyz - vWorld;
    float len = length(d);
    float f = clamp(1.0 - len / uLP[i].w, 0.0, 1.0);
    float lam = 0.7 + 0.3 * max(dot(n, d / max(len, 0.001)), 0.0);
    light = max(light, WARM * (uLS[i] * f * (2.0 - f) * lam));
  }
  vec3 c = mix(uColor * shade * light, uColor, uGlow);
  float f = smoothstep(uFogNear, uFogFar, distance(vWorld, uEye)) * uFogMax;
  // additiv Leuchtendes verblasst im Dunst, statt Dunstfarbe aufzuaddieren
  o = uAdd > 0.5 ? vec4(c, uAlpha * (1.0 - f)) : vec4(mix(c, uFog, f), uAlpha);
}`;

// Instanzen: viele Quader in einem Zeichenaufruf. Je Instanz Matrix (4 × vec4), Farbe mit Deckkraft, [Himmel, lokal, Leuchten, 0].
const IVS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec4 aM0;
layout(location=3) in vec4 aM1;
layout(location=4) in vec4 aM2;
layout(location=5) in vec4 aM3;
layout(location=6) in vec4 aColor;
layout(location=7) in vec4 aInfo;
uniform mat4 uViewProj;
out vec3 vNor; out vec3 vWorld; out vec4 vColor; out vec4 vInfo;
void main() {
  mat4 m = mat4(aM0, aM1, aM2, aM3);
  vec4 w = m * vec4(aPos, 1.0);
  vWorld = w.xyz;
  vNor = normalize(mat3(m) * aNor);
  vColor = aColor; vInfo = aInfo;
  gl_Position = uViewProj * w;
}`;
const IFS = `#version 300 es
precision highp float;
in vec3 vNor; in vec3 vWorld; in vec4 vColor; in vec4 vInfo;
uniform vec3 uFog, uEye, uSkyC;
uniform float uFogNear, uFogFar, uFogMax, uAdd, uMin;
uniform vec4 uLP[4];
uniform float uLS[4];
uniform int uLN;
out vec4 o;
const vec3 WARM = vec3(1.0, 0.84, 0.6);
void main() {
  vec3 n = normalize(vNor);
  float shade = 0.62 + 0.38 * max(dot(n, normalize(vec3(0.35, 1.0, 0.55))), 0.0) + 0.08 * n.y;
  float loc = vInfo.y;
  vec3 light = max(max(uSkyC * vInfo.x, WARM * (loc * (2.0 - loc))), vec3(uMin));
  for (int i = 0; i < 4; i++) {
    if (i >= uLN) break;
    vec3 d = uLP[i].xyz - vWorld;
    float len = length(d);
    float f = clamp(1.0 - len / uLP[i].w, 0.0, 1.0);
    float lam = 0.7 + 0.3 * max(dot(n, d / max(len, 0.001)), 0.0);
    light = max(light, WARM * (uLS[i] * f * (2.0 - f) * lam));
  }
  vec3 c = mix(vColor.rgb * shade * light, vColor.rgb, vInfo.z);
  float f = smoothstep(uFogNear, uFogFar, distance(vWorld, uEye)) * uFogMax;
  o = uAdd > 0.5 ? vec4(c, vColor.a * (1.0 - f)) : vec4(mix(c, uFog, f), vColor.a);
}`;

// Einheitswürfel −0,5…0,5 mit Flächennormalen: 24 Ecken, 36 Indizes
function cube() {
  const pos = [], nor = [], idx = [];
  const faces = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]];
  for (const [a, s] of faces) {
    const u = (a + 1) % 3, v = (a + 2) % 3;
    const base = pos.length / 3;
    const corners = s > 0 ? [[-1, -1], [1, -1], [1, 1], [-1, 1]] : [[-1, -1], [-1, 1], [1, 1], [1, -1]];
    for (const [cu, cv] of corners) {
      const p = [0, 0, 0];
      p[a] = 0.5 * s; p[u] = 0.5 * cu; p[v] = 0.5 * cv;
      const n = [0, 0, 0]; n[a] = s;
      pos.push(...p); nor.push(...n);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint16Array(idx) };
}

const REACH = 2.5;                      // so weit reicht eine Figur um ihre Mitte: Arme, Werkzeug, liegend, Lichthof
const NO_LIGHTS = new Float32Array(16);
const NO_STRENGTH = new Float32Array(4);

export function createBoxLayer(gl) {
  let g = null;                         // GPU-Handles: { prog, vao, vbo, ibo, u }
  let live = 0;
  const motion = new Map();             // id → { x, z, t, phase, speed }
  const geo = cube();
  // Hof (11.9): Instanzen erst bei Bedarf anlegen, damit bisherige Aufrufer dieselben GPU-Objekte behalten
  let inst = null;                      // { prog, vao, u, bufs: Map(name → { buf, bytes }) }
  const herd = new Map();               // Tiere: Schlüssel → { kind, x, z, t, phase, walk }
  let herdSeq = 0;
  const pets = new Map();               // 7F · Glimmerwesen: Schlüssel → { x, y, z, yaw, t, phase, walk } (weich nachgeführt)
  const crops = { sig: null, count: 0, data: null, cache: new Map(), dirty: true };
  let solidBuf = null, softBuf = null, glowBuf = null, actorBuf = null;

  function build(ctx) {
    gl = ctx;
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Figuren-Shader: ${gl.getShaderInfoLog(s)}`);
      return s;
    };
    const prog = gl.createProgram();
    const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
    gl.attachShader(prog, vs); gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(`Figuren-Programm: ${gl.getProgramInfoLog(prog)}`);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    const data = new Float32Array(geo.pos.length * 2);
    for (let i = 0; i < geo.pos.length / 3; i += 1) data.set([...geo.pos.subarray(i * 3, i * 3 + 3), ...geo.nor.subarray(i * 3, i * 3 + 3)], i * 6);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    const u = {};
    for (const name of ['uViewProj', 'uModel', 'uColor', 'uFog', 'uEye', 'uAmb', 'uGlow', 'uAlpha', 'uFogNear', 'uFogFar', 'uFogMax', 'uLP', 'uLS', 'uLN', 'uAdd']) u[name] = gl.getUniformLocation(prog, name);
    g = { prog, vao, vbo, ibo, u };
    live = 4;
  }
  build(gl);

  /** Instanzprogramm und -VAO; Würfel und Indizes teilt es mit der Figurenschicht. */
  function buildInst() {
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Instanz-Shader: ${gl.getShaderInfoLog(s)}`);
      return s;
    };
    const prog = gl.createProgram();
    const vs = sh(gl.VERTEX_SHADER, IVS), fs = sh(gl.FRAGMENT_SHADER, IFS);
    gl.attachShader(prog, vs); gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(`Instanz-Programm: ${gl.getProgramInfoLog(prog)}`);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, g.vbo);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    for (let l = 2; l <= 7; l += 1) { gl.enableVertexAttribArray(l); gl.vertexAttribDivisor(l, 1); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ibo);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    const u = {};
    for (const name of ['uViewProj', 'uFog', 'uEye', 'uSkyC', 'uMin', 'uFogNear', 'uFogFar', 'uFogMax', 'uLP', 'uLS', 'uLN', 'uAdd']) u[name] = gl.getUniformLocation(prog, name);
    inst = { prog, vao, u, bufs: new Map() };
    crops.dirty = true;
  }
  const instObjects = () => (inst ? 2 + inst.bufs.size : 0);
  function freeInst() {
    if (!inst) return;
    try {
      gl.deleteProgram(inst.prog); gl.deleteVertexArray(inst.vao);
      for (const b of inst.bufs.values()) gl.deleteBuffer(b.buf);
    } catch { /* Kontext schon fort */ }
    inst = null;
  }

  function begin(frame) {
    gl.useProgram(g.prog);
    gl.bindVertexArray(g.vao);
    gl.uniformMatrix4fv(g.u.uViewProj, false, frame.viewProj);
    gl.uniform3fv(g.u.uFog, frame.fog);
    gl.uniform3fv(g.u.uEye, frame.eye);
    gl.uniform3fv(g.u.uAmb, frame.amb || [1, 1, 1]);
    gl.uniform1f(g.u.uFogNear, frame.fogNear);
    gl.uniform1f(g.u.uFogFar, frame.fogFar);
    gl.uniform1f(g.u.uFogMax, frame.fogMax);
    gl.uniform4fv(g.u.uLP, frame.lights || NO_LIGHTS);
    gl.uniform1fv(g.u.uLS, frame.strengths || NO_STRENGTH);
    gl.uniform1i(g.u.uLN, frame.lightCount | 0);
    gl.uniform1f(g.u.uAdd, 0);
  }
  function each(parts) {
    for (const part of parts) {
      gl.uniformMatrix4fv(g.u.uModel, false, part.m);
      gl.uniform3fv(g.u.uColor, part.color);
      gl.uniform1f(g.u.uGlow, part.glow || 0);
      gl.uniform1f(g.u.uAlpha, part.alpha ?? 1);
      gl.drawElements(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0);
    }
    return parts.length * 12;
  }

  /** count Instanzen aus data (INSTANCE_FLOATS je Instanz) zeichnen; upload: false nimmt den Pufferinhalt vom letzten Mal. */
  function drawInstances(name, data, count, frame, { add = false, upload = true } = {}) {
    if (!g || !count) return 0;
    if (!inst) buildInst();
    let b = inst.bufs.get(name);
    if (!b) { b = { buf: gl.createBuffer(), bytes: 0 }; inst.bufs.set(name, b); upload = true; }
    gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
    if (upload) {
      const view = data.subarray(0, count * INSTANCE_FLOATS);
      if (view.byteLength > b.bytes) { gl.bufferData(gl.ARRAY_BUFFER, view, gl.DYNAMIC_DRAW); b.bytes = view.byteLength; } else gl.bufferSubData(gl.ARRAY_BUFFER, 0, view);
    }
    const u = inst.u;
    gl.useProgram(inst.prog);
    gl.bindVertexArray(inst.vao);
    for (let l = 2; l <= 7; l += 1) gl.vertexAttribPointer(l, 4, gl.FLOAT, false, INSTANCE_FLOATS * 4, (l - 2) * 16);
    gl.uniformMatrix4fv(u.uViewProj, false, frame.viewProj);
    gl.uniform3fv(u.uFog, frame.fog);
    gl.uniform3fv(u.uEye, frame.eye);
    gl.uniform3fv(u.uSkyC, frame.skyC || frame.amb || [1, 1, 1]);
    gl.uniform1f(u.uMin, frame.minLight ?? 0);
    gl.uniform1f(u.uFogNear, frame.fogNear);
    gl.uniform1f(u.uFogFar, frame.fogFar);
    gl.uniform1f(u.uFogMax, frame.fogMax);
    gl.uniform4fv(u.uLP, frame.lights || NO_LIGHTS);
    gl.uniform1fv(u.uLS, frame.strengths || NO_STRENGTH);
    gl.uniform1i(u.uLN, frame.lightCount | 0);
    gl.uniform1f(u.uAdd, add ? 1 : 0);
    gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, count);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    return count * 12;
  }

  /** Laufbewegung eines Tiers aus der Ortsänderung: Schlüssel key, sonst nächstes Tier derselben Art vom letzten Bild. */
  function herdState(prop, kind, now, taken) {
    let id = prop.key !== undefined && prop.key !== null ? `k:${prop.key}` : null;
    if (!id) {
      let best = null, bd = 2.5;
      for (const [k, st] of herd) {
        if (taken.has(k) || st.kind !== kind || k.startsWith('k:')) continue;
        const d = Math.hypot(st.x - prop.pos[0], st.z - prop.pos[2]);
        if (d < bd) { bd = d; best = k; }
      }
      id = best || `n:${herdSeq += 1}`;
    }
    taken.add(id);
    let st = herd.get(id);
    if (!st) { st = { kind, x: prop.pos[0], z: prop.pos[2], t: now, phase: 0, walk: 0 }; herd.set(id, st); }
    const dt = Math.min(0.25, Math.max(0, now - st.t));
    if (dt > 0) {
      const v = Math.hypot(prop.pos[0] - st.x, prop.pos[2] - st.z) / dt;
      st.walk += (Math.min(1, v / 0.8) - st.walk) * Math.min(1, dt * 8);
      st.phase += dt * (2 + Math.min(v, 4) * 6);
      st.x = prop.pos[0]; st.z = prop.pos[2]; st.t = now;
    }
    return st;
  }

  /** 7F · Glimmerwesen folgen ihrem Ziel weich (Abstand und Drehung klingen in rund 0,2 s ab), Laufen aus der Bewegung. */
  function petState(prop, now, taken) {
    const id = `p:${prop.key ?? prop.id}`;
    taken.add(id);
    let st = pets.get(id);
    if (!st) { st = { x: prop.pos[0], y: prop.pos[1], z: prop.pos[2], yaw: Number(prop.yaw) || 0, t: now, phase: 0, walk: 0 }; pets.set(id, st); }
    const dt = Math.min(0.25, Math.max(0, now - st.t));
    st.t = now;
    const far = Math.hypot(prop.pos[0] - st.x, prop.pos[2] - st.z) > 6;            // Ortswechsel: springen statt gleiten
    const k = far ? 1 : 1 - Math.exp(-dt * 5);
    const ox = st.x, oz = st.z;
    st.x += (prop.pos[0] - st.x) * k; st.y += (prop.pos[1] - st.y) * k; st.z += (prop.pos[2] - st.z) * k;
    let dy = (Number(prop.yaw) || 0) - st.yaw;
    dy -= Math.round(dy / (2 * Math.PI)) * 2 * Math.PI;
    st.yaw += dy * (far ? 1 : 1 - Math.exp(-dt * 6));
    if (dt > 0) {
      const v = far ? 0 : Math.hypot(st.x - ox, st.z - oz) / dt;
      st.walk += (Math.min(1, v / 0.9) - st.walk) * Math.min(1, dt * 8);
      st.phase += dt * (2 + Math.min(v, 5) * 7);
    }
    return st;
  }

  /** Hof: props zeichnen (feste Teile sofort, Pflanzen aus dem Zwischenspeicher). → { tris, soft, glow } für später. */
  function drawProps(props, frame, now) {
    const out = { tris: 0, soft: { data: null, count: 0 }, glow: { data: null, count: 0 } };
    if (!g || !Array.isArray(props) || !props.length) return out;
    const raw = typeof frame.rawAt === 'function' ? frame.rawAt : () => 0xf0;
    const keys = [];
    const cropList = [];
    let n = 0, ns = 0, ng = 0;
    const taken = new Set();
    const sort = (parts, light) => {
      const solid = [], soft = [], glow = [];
      for (const p of parts) ((p.add ? glow : (p.alpha ?? 1) < 1 ? soft : solid)).push(p);
      if (solid.length) { solidBuf = packParts(solid, light, solidBuf, n); n += solid.length; }
      if (soft.length) { softBuf = packParts(soft, light, softBuf, ns); ns += soft.length; }
      if (glow.length) { glowBuf = packParts(glow, light, glowBuf, ng); ng += glow.length; }
    };
    for (const prop of props) {
      const p = prop?.pos;
      if (!point3(p)) continue;
      if (prop.kind === 'crop') {
        const light = raw(Math.floor(p[0]), Math.floor(p[1]) + 1, Math.floor(p[2]));
        const key = `${p[0]},${p[1]},${p[2]}|${prop.id}|${prop.stage | 0}|${prop.dead ? 1 : 0}|${light}`;
        keys.push(key);
        cropList.push([key, prop, light]);
      } else if (prop.kind === 'animal') {
        const kind = animalKind(prop.id) || String(prop.id);
        const st = herdState(prop, kind, now, taken);
        sort(animalParts(prop, { walk: st.walk, phase: st.phase, time: now }), raw(Math.floor(p[0]), Math.floor(p[1] + 0.5), Math.floor(p[2])));
      } else if (prop.kind === 'pet') {                                           // 7F
        const st = petState(prop, now, taken);
        const shown = { ...prop, pos: [st.x, st.y, st.z], yaw: st.yaw };
        sort(petParts(shown, { walk: st.walk, phase: st.phase, time: now }), raw(Math.floor(st.x), Math.floor(st.y + 0.3), Math.floor(st.z)));
      } else if (prop.kind === 'field' || prop.kind === 'feed' || prop.kind === 'job' || prop.kind === 'shadow') {
        sort(propParts(prop, { time: now, eye: frame.eye }), raw(Math.floor(p[0]), Math.floor(p[1]) + 1, Math.floor(p[2])));
      } else if (prop.kind === 'creature' || prop.kind === 'guardian') {
        // 7K: Licht an der Körpermitte (Schweber höher); Leuchtteile halten Wesen auch in dunkler Nacht sichtbar
        sort(propParts(prop, { time: now, eye: frame.eye }), raw(Math.floor(p[0]), Math.floor(p[1] + 0.5 + (Number(prop.lift) || 0)), Math.floor(p[2])));
      } else if (sceneProp(prop.kind)) {
        sort(sceneParts(prop, { time: now, eye: frame.eye }), raw(Math.floor(p[0]), Math.floor(p[1] + 0.6), Math.floor(p[2])));
      }
    }
    for (const k of herd.keys()) if (!taken.has(k)) herd.delete(k);
    for (const k of pets.keys()) if (!taken.has(k)) pets.delete(k);
    // Pflanzen: nur neu packen und hochladen, wenn sich die Liste geändert hat
    const sig = keys.join(';');
    let upload = false;
    if (sig !== crops.sig || crops.dirty) {
      if (crops.cache.size > 4096) crops.cache.clear();
      let total = 0;
      const chunks = cropList.map(([key, prop, light]) => {
        let d = crops.cache.get(key);
        if (!d) { const parts = cropParts(prop); d = { data: packParts(parts, light).slice(0, parts.length * INSTANCE_FLOATS), count: parts.length }; crops.cache.set(key, d); }
        total += d.count;
        return d;
      });
      if (!crops.data || crops.data.length < total * INSTANCE_FLOATS) crops.data = new Float32Array(Math.max(total * INSTANCE_FLOATS, 24 * 256));
      let o = 0;
      for (const d of chunks) { crops.data.set(d.data, o); o += d.data.length; }
      crops.count = total;
      crops.sig = sig;
      crops.dirty = false;
      upload = true;
    }
    if (crops.count) out.tris += drawInstances('crops', crops.data, crops.count, frame, { upload });
    if (n) out.tris += drawInstances('props', solidBuf, n, frame);
    out.soft = { data: softBuf, count: ns };
    out.glow = { data: glowBuf, count: ng };
    return out;
  }

  return {
    /** → Zahl der gezeichneten Dreiecke */
    drawActors(actors, frame, now) {
      if (!g || !actors?.length) return 0;
      const raw = typeof frame.rawAt === 'function' ? frame.rawAt : () => 0xf0;
      let n = 0;
      const seen = new Set();
      for (const a of actors) {
        if (!a?.pos) continue;
        if (a.hidden) {                              // hidden: nicht zeichnen, bleibt aber Partnerin einer Umarmung (Ich-Sicht)
          if (a.thread && frame.later) frame.later.push(...actorParts(a, { time: now, eye: frame.eye, view: frame.view || null }));
          continue;
        }
        const id = a.id ?? a.slot;
        seen.add(id);
        let st = motion.get(id);
        if (!st) { st = { x: a.pos[0], z: a.pos[2], t: now, phase: 0, speed: 0 }; motion.set(id, st); }
        const dt = Math.min(0.25, Math.max(0, now - st.t));
        if (dt > 0) {
          const v = Math.hypot(a.pos[0] - st.x, a.pos[2] - st.z) / dt;
          st.speed += (Math.min(v, 6) - st.speed) * Math.min(1, dt * 10);
          st.phase += dt * (4 + st.speed * 1.6);
          st.x = a.pos[0]; st.z = a.pos[2]; st.t = now;
        }
        // Außerhalb des Bilds läuft nur die Bewegung weiter. Faden und Leuchtpunkt reichen weiter als die Figur selbst.
        const at = point3(a.rest?.bed) ? a.rest.bed : a.pos;
        if (frame.inSight && !a.thread && !a.gesture?.target && !frame.inSight([at[0], at[1] + 1, at[2]], REACH)) continue;
        const partner = a.gesture?.with ? actors.find((b) => b?.id === a.gesture.with)?.pos || null : null;
        const parts = actorParts(a, { swing: Math.sin(st.phase) * Math.min(1, st.speed / 3), time: now, partner, blocks: frame.blocks, eye: frame.eye });
        const solid = [];
        for (const part of parts) {
          if ((part.alpha ?? 1) < 1 || part.xray || part.add) { if (frame.later) frame.later.push(part); } else solid.push(part);
        }
        // ruhende Figur: Licht auf dem Bett statt am Fußpunkt
        const [x, y, z] = point3(a.rest?.bed) ? [a.rest.bed[0] + 0.5, a.rest.bed[1] + 0.6, a.rest.bed[2] + 0.5] : a.pos;
        const hip = raw(Math.floor(x), Math.floor(y + 0.5), Math.floor(z)), top = raw(Math.floor(x), Math.floor(y + 1.5), Math.floor(z));
        const list = frame.later ? solid : parts;
        actorBuf = packParts(list, (Math.max(hip >> 4, top >> 4) << 4) | Math.max(hip & 15, top & 15), actorBuf, n);
        n += list.length;
      }
      for (const id of motion.keys()) if (!seen.has(id)) motion.delete(id);
      return n ? drawInstances('actors', actorBuf, n, frame) : 0;
    },
    /** add: true zeichnet als additives Leuchten (Mischung setzt der Aufrufer), Dunst blendet dann aus statt einzufärben. */
    drawBoxes(parts, frame, { add = false } = {}) {
      if (!g || !parts?.length) return 0;
      begin(frame);
      if (add) gl.uniform1f(g.u.uAdd, 1);
      const tris = each(parts);
      gl.bindVertexArray(null);
      return tris;
    },
    drawInstances,
    drawProps,
    restore(ctx) { g = null; inst = null; live = 0; build(ctx); crops.dirty = true; },
    lose() { g = null; inst = null; live = 0; crops.dirty = true; },
    dispose() {
      freeInst();
      if (!g) return;
      try {
        gl.deleteProgram(g.prog); gl.deleteVertexArray(g.vao); gl.deleteBuffer(g.vbo); gl.deleteBuffer(g.ibo);
      } catch { /* Kontext schon fort */ }
      g = null;
      live = 0;
      motion.clear();
      herd.clear();
      pets.clear();
      crops.cache.clear();
    },
    objects: () => live + instObjects(),
  };
}

// ---------- Steinhälften (7M, technik.md 16.9) ----------
const STONE_CORD = [0.3, 0.22, 0.14];
const STONE_CORE = [1, 0.86, 0.52];
const STONE_HALO = [1, 0.78, 0.38];
/** Anhänger der Steinhälfte im Rumpfraum (upper): Schnur, gestufte Halbraute, Hof nach Stärke glow (0…1). */
export function stoneParts(upper, front, slot, glow, time = 0) {
  const g = clamp(Number(glow) || 0, 0, 1);
  const side = slot === 2 ? 1 : -1;            // Hälfte zur Mitte hin: Platz 1 links, Platz 2 rechts
  const z = front - 0.03;
  const parts = [];
  const at = (x, y, sx, sy, color, light, more = {}) => parts.push({ m: chain(upper, translate(x, y, z), scale(sx, sy, 0.04)), color, glow: light, ...more });
  at(0, 1.29, 0.018, 0.16, STONE_CORD, 0);
  const core = shade(STONE_CORE, 0.55 + 0.45 * g);
  const light = 0.3 + 0.7 * g;
  // drei Stufen einer Raute, an der Bruchkante (x = 0) gerade
  for (const [y, w] of [[1.2, 0.035], [1.165, 0.07], [1.13, 0.035]]) at(side * w / 2, y, w, 0.035, core, light);
  at(0, 1.165, 0.008, 0.1, shade(STONE_CORE, 0.4 + 0.6 * g), light);   // helle Bruchkante
  if (g >= 0.05) {
    const pulse = g >= 0.85 ? 0.85 + 0.15 * Math.sin(time * 3) : 1;
    const c = chain(upper, translate(side * 0.02, 1.165, z));
    parts.push({ m: chain(c, scale(0.12 + 0.1 * g, 0.14 + 0.1 * g, 0.06)), color: STONE_HALO, glow: 1, alpha: 0.22 * g * pulse, add: true });
    parts.push({ m: chain(c, scale(0.26 + 0.3 * g, 0.28 + 0.3 * g, 0.1)), color: STONE_HALO, glow: 1, alpha: 0.08 * g * pulse, add: true });
  }
  return parts;
}
