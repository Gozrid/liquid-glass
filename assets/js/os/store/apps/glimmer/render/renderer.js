// renderer.js — Glimmertal: WebGL-2-Kontext, Puffer, Zeichenfolge, Aufräumen. Eigentümer: Darstellung (R).
//
// createRenderer(canvas, { blocks, … }) → { submitChunk, dropChunk, draw, capture, resize, setFog, stats, dispose, mode, meshOf, lightAt }
//   (technik.md 8.5 und 9.4)
//   submitChunk(input)    input = world.meshInput(chunkPos, jobId). Der Renderer kopiert die Felder; die Welt behält ihre Daten.
//                         Je Teilstück gilt nur die zuletzt eingereichte Auftragsnummer: ein wartender Auftrag wird ersetzt,
//                         eine verspätete ältere Antwort verworfen. Je Teilstück liegen höchstens zwei Aufträge beim Worker
//                         (der laufende und der neueste), weitere Änderungen fassen sich im wartenden Auftrag zusammen.
//   dropChunk([cx,cy,cz]) gibt die GPU-Puffer frei und verwirft wartende Aufträge des Teilstücks.
//   draw({ camera, actors, sky, time, marks, lights })
//     camera  aus camera.js
//     actors  [{ id, slot, pos, yaw, pitch, look?, held?, gesture?, thread?, hidden? }] – Aussehen, gehaltener Block oder Gegenstand,
//             Geste und Glimmerfaden wie in actors.js (technik.md 10.6); hidden: wird nicht gezeichnet, zählt aber als Partnerin
//             einer Umarmung, mit thread zeichnet sie nur das Lichtband von unten rechts im Bild zum Ziel
//     sky     { color: [r,g,b] 0–1, light: 0–1 } oder skyAt(minute) aus sky.js mit sun, moon, stars, zenith und tint.
//             Fehlen die Zusätze, zeichnet der Renderer einen sanften Verlauf aus color, ohne Sonne, Mond und Sterne.
//     time    Sekunden (Bewegung der Figuren, Gesten, Funkeln, Pulsieren)
//     marks   [{ pos, kind: 'hit' | 'adjacent' }], [{ pos, kind: 'anchor', anchorKind, active? }] (Baumeister),
//             [{ pos, kind: 'ghost', blockId, mine }] (durchscheinender Bauvorschlag), [{ pos, kind: 'beacon', slot }] (Leuchtpunkt
//             durch Wände), [{ pos: Zelle, kind: 'lit', slot }] (goldener Schimmer), [{ pos: Punkt, kind: 'goal' }] (Ziel des Schritts)
//     lights  [{ pos: [x,y,z], radius, strength 0…1 }] – höchstens MAX_LIGHTS Punktlichter, die nächsten zur Kamera zuerst.
//             Wände verdecken sie nicht. Sie beleuchten Blöcke und Figuren.
//   draw({ …, props, weather, season, skyOpen })   Hof (technik.md 11.9); fehlen alle vier, zeichnet draw wie in Phase 1
//     props   [{ kind: 'field', pos, wet } | { kind: 'feed', pos, level 1…3 } | { kind: 'crop', pos, id, stage 0…3, dead } | { kind: 'animal', id, pos, yaw, mood,
//             ready, key? } | { kind: 'job', pos, ready }] – Teile aus actors.js (propParts), instanziert gezeichnet; Pflanzen
//             bleiben auf der GPU, solange sich Zelle, Art, Stufe, tot und Licht nicht ändern. key (wahlfrei) ordnet ein Tier
//             über Bilder hinweg zu (Laufen aus der Ortsänderung), sonst das nächste Tier derselben Art.
//     weather { kind: 'sun' | 'rain' | 'storm' | 'snow' | 'fog', strength 0…1 } – Look aus sky.js weatherLook: Himmel und Dunst
//             grauer, Sichtweite kürzer, Regen und Schnee als Teilchen um die Kamera (an der Welt verankert), Gewitter mit
//             Aufhellen (flashAt). Das Licht aus sky bleibt maßgeblich.
//     season  'spring' | 'summer' | 'autumn' | 'winter' – färbt die grünen Texel von Gras und Laub (seasonOf), Frühling mit
//             Blüten, Winter mit Schnee auf Gras und Laub. Fehlt es, bleiben die Kacheln unverändert.
//     skyOpen (x, y, z) → bool (wahlfrei, wie world.skyTop): Teilchen nur unter freiem Himmel; fehlt es, überall.
//     actors[i].rest { bed: [x,y,z] } liegende Figur auf dem Bett; actors[i].held mit Werkzeug: Hacke oder Kanne in der Stufenfarbe.
//   setWater([cx,cy,cz], cells | null)   Wasserflächen eines Teilstücks aus water.cells ([{ pos, level }], 11.4); null entfernt
//             sie. Netz aus mesh.js buildWater (Nachbarn über Teilstückgrenzen eingerechnet), durchscheinend nach den festen
//             Flächen gezeichnet, mit Tiefentest, ohne Tiefe zu schreiben, Wellen im Shader. Licht aus dem eingereichten
//             Lichtfeld. dropChunk lässt Wasser stehen; die Sitzung entfernt es mit setWater(pos, null).
//             Liegt das Auge der Kamera in einer Wasserzelle unter ihrem Stand (stats().underwater), gilt für das ganze Bild DIVE:
//             dichter Dunst in der Wasserfarbe, kein Himmel, kein Regen oder Schnee, die Oberfläche ist von unten zu sehen.
//   Helligkeit einer Fläche: das Größte aus Himmelslicht · sky.light (getönt mit sky.tint), lokalem Licht (warm), den
//   Punktlichtern (warm) und minLight. Lokales Licht l = Wert/15 und Punktlicht f = 1 − Abstand/Radius wirken als l·(2 − l):
//   nah fast voll, nach außen weich auslaufend, eine Laterne und ein gleich weit reichendes Punktlicht leuchten also gleich.
//   minLight gilt voll bis 8 Blöcke vor der Kamera und sinkt bis 30 Blöcke auf gut die Hälfte: in der Tiefe bleibt die
//   Umgebung der Figur erkennbar, Fernes versinkt im Dunkel. Blöcke mit eigenem Leuchten (BlockDef.light)
//   dunkelt nichts ab. Der Dunst nimmt die Himmelsfarbe an, auf unbeleuchteten Flächen (Höhle) eine dunkle Fassung davon.
//   Zeichenfolge: Himmel (Verlauf, Sterne, Mond, Sonne), undurchsichtige Teilstücke von nah nach fern, Figuren und Rahmen,
//   durchsichtige Flächen von fern nach nah, durchscheinende Marken, additives Leuchten mit Tiefentest (Lichtband des Fadens,
//   Schimmer), zuletzt Leuchtpunkte ohne Tiefentest (erst gemischt, dann additiv). Der Faden ändert kein Blocklicht; sein Punktlicht kommt über lights. Teilstücke außerhalb
//   des Sichtkegels entfallen. Arbeit pro Bild wächst nur mit der Zahl der Teilstücke und Figuren, nie mit der Zahl der Blöcke.
//   capture({ maxWidth = 1600 }) → Promise<Blob>   PNG des nächsten gezeichneten Bilds, höchstens maxWidth breit (Seitenverhältnis
//                         bleibt). Ein Kontextverlust und dispose() lehnen offene Aufnahmen ab, ohne Kontext lehnt capture gleich ab.
//   lightAt(x, y, z) → { sky, local } (0–15) aus dem zuletzt eingereichten Lichtfeld; ohne Teilstück { sky: 15, local: 0 }
//   resize(width, height, dpr = 1)   CSS-Größe und Pixeldichte → Größe der Zeichenfläche
//   setFog(far)           Sichtweite in Blöcken ab dem nächsten Bild (Vorgabe: Option fogFar)
//   stats() → { chunks, pendingJobs, triangles, frameMs, mode, queued, inFlight, discarded, meshed, gpu: { buffers, vaos,
//               textures, programs }, gpuBytes, cpuBytes, contextLosses, disposed, water: { chunks, meshes, cells, quads },
//               props, particles, weather, underwater }
//   dispose()             beendet Worker und offene Aufträge, gibt alle GPU-Ressourcen frei; wiederholter Aufruf ist harmlos.
//   mode() → 'worker' | 'main' | 'off'   ·   meshOf([cx,cy,cz]) → { jobId, faces, quads: { opaque, transparent } } oder null
//
// Optionen: createWorker() → Worker-ähnliches Objekt (postMessage, terminate, onmessage, onerror) – Vorgabe ist der Modul-Worker
//   mesh-worker.js; wirft der Aufruf, rechnet der Hauptfaden. maxInFlight (4) Aufträge liegen gleichzeitig beim Worker.
//   workerTimeout (2000 ms) bis zur ersten Antwort, sonst Hauptfaden. Danach gilt workerSilence (5000 ms): Schweigt der Worker so
//   lange zu einem offenen Auftrag und sind seitdem 60 Bilder gezeichnet, übernimmt ebenfalls der Hauptfaden. fogFar (112) Sichtweite in Blöcken, später setFog, minLight (0,16),
//   mainBudgetMs (6) Rechenzeit je Takt im Hauptfaden. onContext(zustand) meldet 'lost', 'restored' und 'failed' (der Neuaufbau
//   nach der Rückkehr ist gescheitert, es bleibt beim leeren Bild).
// Kontextverlust: die gepackten Netze bleiben im Hauptspeicher und werden nach der Wiederherstellung neu hochgeladen.
//
// GPU-Format je Ecke 8 Bytes: x, y, z (0…16), Normale (0…5), Licht (Himmel·16 + lokal), eigenes Leuchten (0–15), Texturebene (u16).
// Ein gemeinsamer Indexpuffer beschreibt alle Vierecke (0,1,2, 0,2,3). packMesh(teilnetz, layerOf, count, glow?, season?) ist für
// Prüfungen exportiert (glow aus glowOf(blocks), fehlt es: 0; season aus seasonOf(blocks) legt die Art 1 Gras, 2 Laub in die
// oberen vier Bits des Leuchtbytes). MAX_LIGHTS = 4. SEASONS = ['spring', 'summer', 'autumn', 'winter'].
// Programme, Puffer und VAOs für Hof, Wasser und Wetter entstehen erst beim ersten Gebrauch: ohne sie bleiben die Zählerstände
// der Phase 1.

import { buildMesh, materialsFrom, padIndex, SIZE, buildWater, waterHeight, WATER_STRIDE } from './mesh.js';
import { buildAtlas, kindOf, glowOf, seasonOf } from './atlas.js';
import { perspective, viewMatrix, mul, forward, right } from './camera.js';
import { createBoxLayer, markParts, INSTANCE_FLOATS } from './actors.js';
import { weatherLook, weatherColor } from './sky.js';

export const MAX_LIGHTS = 4;

const WORKER_URL = new URL('./mesh-worker.js', import.meta.url);
const defaultWorker = () => new Worker(WORKER_URL, { type: 'module' });
const MAX_QUADS = SIZE * SIZE * SIZE * 6;               // mehr Flächen kann ein Teilstück nicht haben
const STRIDE = 8;
// Auge unter Wasser: dichter Dunst in der Farbe des Wassers, schon an der Kamera leicht (near < 0), nach 14 Blöcken ist nichts mehr zu sehen
const DIVE = Object.freeze({ near: -4, far: 14, fogMax: 0.96, dim: 0.55 });
const PER_CHUNK = 2;                                    // gleichzeitige Aufträge je Teilstück beim Worker
const keyOf = (p) => `${p[0] | 0},${p[1] | 0},${p[2] | 0}`;

export const SEASONS = Object.freeze(['spring', 'summer', 'autumn', 'winter']);

/** Teilnetz aus buildMesh → 8 Bytes je Ecke für die GPU. season (seasonOf) setzt die oberen vier Bits des Leuchtbytes. */
export function packMesh(sub, layerOf, count, glow = null, season = null) {
  const verts = sub.quads * 4;
  const out = new Uint8Array(verts * STRIDE);
  const { positions: p, normals: n, material: m, light: l } = sub;
  for (let v = 0; v < verts; v += 1) {
    const o = v * STRIDE, i = v * 3;
    const nx = n[i], ny = n[i + 1], nz = n[i + 2];
    const mat = m[v];
    const layer = mat < count ? layerOf[mat * 3 + kindOf(ny)] : 0;
    out[o] = p[i]; out[o + 1] = p[i + 1]; out[o + 2] = p[i + 2];
    out[o + 3] = nx > 0 ? 0 : nx < 0 ? 1 : ny > 0 ? 2 : ny < 0 ? 3 : nz > 0 ? 4 : 5;
    out[o + 4] = l[v];
    out[o + 5] = (glow && mat < count ? glow[mat] : 0) | (season && mat < count ? season[mat] << 4 : 0);
    out[o + 6] = layer & 255; out[o + 7] = layer >> 8;
  }
  return out;
}

const VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in uint aNor;
layout(location=2) in uint aLight;
layout(location=3) in uint aLayer;
layout(location=4) in uint aGlow;
uniform mat4 uViewProj;
uniform vec3 uOrigin;
out vec2 vUV; flat out float vLayer; out float vSky; out float vLoc; flat out float vShade; flat out float vGlow; flat out vec3 vN; out vec3 vWorld; flat out float vKind;
const vec3 N[6] = vec3[6](vec3(1.0, 0.0, 0.0), vec3(-1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), vec3(0.0, -1.0, 0.0), vec3(0.0, 0.0, 1.0), vec3(0.0, 0.0, -1.0));
const float SHADE[6] = float[6](0.84, 0.84, 1.0, 0.58, 0.72, 0.72);
void main() {
  int k = int(aNor);
  vec3 n = N[k];
  vec3 w = uOrigin + aPos;
  // Texturkoordinaten aus Normale und Position: oben/unten (x, z), Seiten waagrecht entlang der Fläche, senkrecht −y
  vUV = n.y != 0.0 ? w.xz : vec2(n.x != 0.0 ? -w.z * n.x : w.x * n.z, -w.y);
  vLayer = float(aLayer);
  vSky = float(aLight >> 4u) / 15.0;
  vLoc = float(aLight & 15u) / 15.0;
  vShade = SHADE[k];
  vGlow = float(aGlow & 15u) / 15.0;
  vKind = float(aGlow >> 4u);
  vN = n;
  vWorld = w;
  gl_Position = uViewProj * vec4(w, 1.0);
}`;
const FS = `#version 300 es
precision highp float;
precision mediump sampler2DArray;
in vec2 vUV; flat in float vLayer; in float vSky; in float vLoc; flat in float vShade; flat in float vGlow; flat in vec3 vN; in vec3 vWorld; flat in float vKind;
uniform sampler2DArray uTex;
uniform vec3 uFog, uEye, uSkyC;
uniform float uMin, uFogNear, uFogFar, uFogMax, uFogEven, uOpaque;
uniform int uSeason;
uniform vec4 uLP[4];
uniform float uLS[4];
uniform int uLN;
out vec4 o;
const vec3 WARM = vec3(1.0, 0.84, 0.6);
float hash2(vec2 p) { p = fract(p * vec2(0.1031, 0.103)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
// Jahreszeit (11.9): färbt nur grüne Texel von Gras (vKind 1) und Laub (vKind 2); Erde am Grasrand bleibt, wie sie ist
vec3 seasonal(vec3 c) {
  float green = smoothstep(0.04, 0.14, c.g - max(c.r, c.b));
  if (green <= 0.0) return c;
  float l = dot(c, vec3(0.3, 0.59, 0.11));
  bool top = vN.y > 0.5, grass = vKind < 1.5;
  vec3 s = c;
  if (uSeason == 0) {
    s = c * vec3(1.04, 1.07, 0.88);
    if (grass && top) {
      float h = hash2(floor(vWorld.xz * 16.0));
      if (h > 0.972) s = h > 0.988 ? vec3(1.0, 0.97, 0.9) : vec3(1.0, 0.86, 0.3);
    }
  } else if (uSeason == 1) {
    s = c * vec3(0.84, 0.97, 0.66);
  } else if (uSeason == 2) {
    if (grass) {
      // goldenes, noch leicht grünes Gras mit welken Flecken (je halber Block)
      float h = hash2(floor(vWorld.xz * 2.0));
      s = mix(c * vec3(1.0, 0.95, 0.75), vec3(l * 1.38, l * 1.16, l * 0.55), 0.42 + 0.3 * h);
    }
    else {
      float h = hash2(floor(vWorld.xz) + floor(vWorld.y) * 7.13);
      s = h < 0.4 ? vec3(l * 1.95, l * 0.95, l * 0.34) : h < 0.75 ? vec3(l * 1.75, l * 1.42, l * 0.38) : vec3(l * 1.9, l * 0.62, l * 0.36);
    }
  } else if (uSeason == 3) {
    vec3 snow = vec3(0.9, 0.93, 0.98) * (0.9 + 0.3 * l);
    if (grass) s = snow;
    else s = top ? mix(vec3(l * 0.78, l * 1.02, l * 0.92), snow, 0.65) : vec3(l * 0.78, l * 1.02, l * 0.92);
  }
  return mix(c, s, green);
}
void main() {
  vec4 c = texture(uTex, vec3(vUV, vLayer));
  if (uOpaque > 0.5 && c.a < 0.5) discard;          // Ausschnitt (Zaunlücken); undurchsichtige Kacheln haben überall 255
  if (uSeason >= 0 && vKind > 0.5) c.rgb = seasonal(c.rgb);
  float a = mix(c.a, 1.0, uOpaque);
  if (a < 0.02) discard;
  float dist = distance(vWorld, uEye);
  vec3 light = max(uSkyC * vSky, WARM * (vLoc * (2.0 - vLoc) * (1.0 - 0.85 * uFogEven)));
  light = max(light, vec3(uMin * mix(1.0, 0.55, smoothstep(8.0, 30.0, dist))));
  for (int i = 0; i < 4; i++) {
    if (i >= uLN) break;
    vec3 d = uLP[i].xyz - vWorld;
    float len = length(d);
    float f = clamp(1.0 - len / uLP[i].w, 0.0, 1.0);
    float lam = 0.7 + 0.3 * max(dot(vN, d / max(len, 0.001)), 0.0);
    light = max(light, WARM * (uLS[i] * f * (2.0 - f) * lam));
  }
  vec3 col = c.rgb * light * vShade;
  if (vGlow > 0.0) col = mix(col, c.rgb * mix(1.0, vShade, 0.3), min(1.0, vGlow * 1.5));
  float f = smoothstep(uFogNear, uFogFar, dist) * uFogMax;
  // Ab halbem Licht gleich hell: Sonst zeichnet die Schattierung der Blockkanten im Dunst dunkle Linien
  vec3 fog = uFog * mix(0.15, 1.0, smoothstep(0.0, 0.5, max(uFogEven, max(vSky, max(vLoc, vGlow)))));
  o = vec4(mix(col, fog, f), a);
}`;
// Wasser (11.9): durchscheinend, Oberfläche wogt, Kräuseln mit der Zeit, fallendes Wasser als Wand mit Streifen nach unten
const WVS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in uvec4 aInfo;
uniform mat4 uViewProj;
uniform vec3 uOrigin;
uniform float uTime;
out vec3 vWorld; out float vSky; out float vLoc; flat out vec3 vN; flat out float vFall;
const vec3 N[6] = vec3[6](vec3(1.0, 0.0, 0.0), vec3(-1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), vec3(0.0, -1.0, 0.0), vec3(0.0, 0.0, 1.0), vec3(0.0, 0.0, -1.0));
void main() {
  vec3 w = uOrigin + aPos;
  if ((aInfo.z & 1u) != 0u) w.y += 0.018 * sin(w.x * 1.9 + uTime * 1.7) * cos(w.z * 1.6 - uTime * 1.3);
  vWorld = w;
  vSky = float(aInfo.y >> 4u) / 15.0;
  vLoc = float(aInfo.y & 15u) / 15.0;
  vN = N[int(aInfo.x)];
  vFall = (aInfo.z & 2u) != 0u ? 1.0 : 0.0;
  gl_Position = uViewProj * vec4(w, 1.0);
}`;
const WFS = `#version 300 es
precision highp float;
in vec3 vWorld; in float vSky; in float vLoc; flat in vec3 vN; flat in float vFall;
uniform vec3 uWater, uFog, uEye, uSkyC, uSunDir;
uniform float uMin, uFogNear, uFogFar, uFogMax, uFogEven, uTime, uSun;
uniform vec4 uLP[4];
uniform float uLS[4];
uniform int uLN;
out vec4 o;
const vec3 WARM = vec3(1.0, 0.84, 0.6);
void main() {
  // Von unten (Auge im Wasser) nur die Oberfläche: Seiten liegen auf den Wänden des Beckens und würden mit ihnen flimmern
  if (!gl_FrontFacing && vN.y < 0.5) discard;
  float t = uTime;
  vec3 v = normalize(uEye - vWorld);
  float ripple;
  if (vN.y > 0.5) {
    ripple = (sin(vWorld.x * 3.1 + t * 1.3 + sin(vWorld.z * 2.3 - t * 0.9) * 1.4) * 0.5 + 0.5)
           * (sin(vWorld.z * 2.7 + t * 1.1 + sin(vWorld.x * 1.9 + t * 0.6)) * 0.5 + 0.5);
  } else {
    float along = vN.x != 0.0 ? vWorld.z : vWorld.x;
    float speed = vFall > 0.5 ? 11.0 : 2.4;
    ripple = (sin(vWorld.y * 6.0 + t * speed + sin(along * 5.0) * 2.0) * 0.5 + 0.5) * (0.6 + 0.4 * (sin(along * 9.0 + 1.7) * 0.5 + 0.5));
  }
  vec3 col = uWater * (0.84 + 0.32 * ripple);
  float dist = distance(vWorld, uEye);
  vec3 light = max(uSkyC * vSky, WARM * (vLoc * (2.0 - vLoc) * (1.0 - 0.85 * uFogEven)));
  light = max(light, vec3(uMin * mix(1.0, 0.55, smoothstep(8.0, 30.0, dist))));
  for (int i = 0; i < 4; i++) {
    if (i >= uLN) break;
    vec3 d = uLP[i].xyz - vWorld;
    float len = length(d);
    float f = clamp(1.0 - len / uLP[i].w, 0.0, 1.0);
    light = max(light, WARM * (uLS[i] * f * (2.0 - f)));
  }
  vec3 c = col * light * (vN.y > 0.5 ? 1.0 : 0.84);
  if (vN.y > 0.5 && uSun > 0.0) {
    vec3 r = reflect(-v, vN);
    c += vec3(1.0, 0.95, 0.8) * pow(max(dot(r, uSunDir), 0.0), 48.0) * 0.55 * uSun * vSky;
  }
  if (vFall > 0.5) c = mix(c, vec3(0.9, 0.95, 1.0) * light, smoothstep(0.8, 1.0, ripple) * 0.55);
  float fres = 1.0 - abs(dot(v, vN));
  float a = (vN.y > 0.5 ? 0.56 : 0.5) + 0.3 * fres * fres + vFall * 0.14;
  float f = smoothstep(uFogNear, uFogFar, dist) * uFogMax;
  vec3 fog = uFog * mix(0.15, 1.0, smoothstep(0.0, 0.5, max(uFogEven, max(vSky, vLoc))));
  o = vec4(mix(c, fog, f), mix(a, 1.0, f));
}`;
// Himmel: ein bildschirmfüllendes Dreieck, die Blickrichtung je Pixel aus der Kamerabasis
const SKY_VS = `#version 300 es
out vec2 vNdc;
void main() {
  vec2 p = vec2(float((gl_VertexID & 1) << 2) - 1.0, float((gl_VertexID & 2) << 1) - 1.0);
  vNdc = p;
  gl_Position = vec4(p, 1.0, 1.0);
}`;
const SKY_FS = `#version 300 es
precision highp float;
in vec2 vNdc;
uniform vec3 uRight, uUp, uFwd, uHorizon, uZenith, uSunDir, uMoonDir;
uniform vec2 uTan;
uniform float uSun, uMoon, uStars, uTime;
out vec4 o;
float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.103, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
void main() {
  vec3 d = normalize(uFwd + vNdc.x * uTan.x * uRight + vNdc.y * uTan.y * uUp);
  float e = d.y;
  vec3 c = e >= 0.0 ? mix(uHorizon, uZenith, smoothstep(0.0, 0.9, e)) : uHorizon * mix(1.0, 0.88, smoothstep(0.0, -0.5, e));
  if (uStars > 0.0 && e > 0.0) {
    vec3 q = d * 90.0;
    vec3 cell = floor(q);
    float h = hash(cell);
    if (h > 0.96) {
      vec3 at = cell + 0.5 + (vec3(hash(cell + 1.7), hash(cell + 3.1), hash(cell + 5.3)) - 0.5) * 0.6;
      vec3 off = q - at;
      off -= d * dot(off, d);
      float s = smoothstep(0.24, 0.0, length(off)) * step(abs(dot(q - at, d)), 0.5);
      float tw = 0.72 + 0.28 * sin(uTime * (1.3 + h * 3.0) + h * 40.0);
      c += vec3(0.95, 0.96, 1.0) * s * tw * uStars * smoothstep(0.0, 0.18, e);
    }
  }
  if (uMoon > 0.0) {
    float m = dot(d, uMoonDir);
    c += vec3(0.5, 0.58, 0.78) * pow(max(m, 0.0), 80.0) * 0.22 * uMoon;
    float disc = smoothstep(0.99935, 0.99962, m);
    float spot = smoothstep(0.9999, 0.99996, dot(d, normalize(uMoonDir + vec3(0.006, 0.008, 0.0)))) * 0.1;
    c = mix(c, vec3(0.93, 0.94, 0.98) - spot, disc * uMoon);
  }
  if (uSun > 0.0) {
    float s = max(dot(d, uSunDir), 0.0);
    c += vec3(1.0, 0.8, 0.55) * (pow(s, 10.0) * 0.2 + pow(s, 400.0) * 0.5) * uSun;
    c = mix(c, vec3(1.0, 0.97, 0.86), smoothstep(0.99885, 0.9992, s) * uSun);
  }
  o = vec4(c, 1.0);
}`;

export function createRenderer(canvas, {
  blocks, createWorker = defaultWorker, maxInFlight = 4, workerTimeout = 2000, workerSilence = 5000, fogFar = 112, minLight = 0.16, mainBudgetMs = 6,
  onContext = () => {},
} = {}) {
  if (!blocks?.list?.length) throw new Error('renderer: blocks fehlt');
  let gl = canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, stencil: false, preserveDrawingBuffer: false });
  if (!gl) throw Object.assign(new Error('renderer: WebGL 2 nicht verfügbar'), { code: 'no_webgl' });

  const materials = materialsFrom(blocks);
  const atlas = buildAtlas(blocks);
  const glow = glowOf(blocks);
  const seasonKinds = seasonOf(blocks);
  const count = blocks.list.length;
  const waterDef = blocks.list[blocks.index?.['block.water']] || null;
  const waterColor = (waterDef?.color || [72, 132, 200]).map((v) => v / 255);

  // ---------- Zustand ----------
  const chunks = new Map();          // key → { pos, origin, ticket, jobId, shown, faces, cpu: { opaque, transparent }, gpu, quads, light }
  const queue = new Map();           // key → wartender Auftrag (höchstens einer je Teilstück, Reihenfolge der ersten Einreichung)
  const inFlight = new Map();        // ticket → Auftrag beim Worker
  let ticketSeq = 0;
  let disposed = false;
  let lost = false;
  let mode = 'main';
  let worker = null;
  let ready = false;
  let drawn = 0;                     // gezeichnete Bilder
  let heard = { at: 0, drawn: 0 };   // letzte Antwort des Workers
  let watchdog = 0;
  let mainTimer = 0;
  let why = '';
  const count$ = { discarded: 0, meshed: 0, errors: 0, contextLosses: 0, triangles: 0, frameMs: 0, lastMs: 0 };
  const gpu = { buffers: 0, vaos: 0, textures: 0, programs: 0 };
  let gpuBytes = 0;
  let cpuBytes = 0;

  // ---------- GPU-Grundausstattung ----------
  let g = null;                      // { prog, u, sky: { prog, u }, tex, ibo }
  let boxes = null;
  // Wasser (11.9): Zellen je Teilstück aus setWater, Stufen weltweit für die Nachbarschaft, Netze im Hauptspeicher und auf der GPU
  const water = new Map();           // key → { pos, origin, cells, cpu, quads, faces, gpu, dirty, dist }
  const levels = new Map();          // Zahlschlüssel der Zelle → Stufe
  let wprog = null;                  // Wasserprogramm, erst mit dem ersten Wasser angelegt
  let rainBuf = null;                // Instanzdaten der Wetterteilchen
  const last = { weather: 'sun', particles: 0, props: 0, crops: 0, animals: 0, flash: 0, underwater: false };

  function program(vsSrc, fsSrc, names) {
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`renderer: Shader – ${gl.getShaderInfoLog(s)}`);
      return s;
    };
    const prog = gl.createProgram();
    const vs = sh(gl.VERTEX_SHADER, vsSrc), fs = sh(gl.FRAGMENT_SHADER, fsSrc);
    gl.attachShader(prog, vs); gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(`renderer: Programm – ${gl.getProgramInfoLog(prog)}`);
    gpu.programs += 1;
    const u = {};
    for (const name of names) u[name] = gl.getUniformLocation(prog, name);
    return { prog, u };
  }

  function initGL() {
    const { prog, u } = program(VS, FS, ['uViewProj', 'uOrigin', 'uSkyC', 'uMin', 'uTex', 'uFog', 'uEye', 'uFogNear', 'uFogFar', 'uFogMax', 'uFogEven', 'uOpaque', 'uLP', 'uLS', 'uLN', 'uSeason']);
    const sky = program(SKY_VS, SKY_FS, ['uRight', 'uUp', 'uFwd', 'uTan', 'uHorizon', 'uZenith', 'uSunDir', 'uMoonDir', 'uSun', 'uMoon', 'uStars', 'uTime']);

    const tex = gl.createTexture();
    gpu.textures += 1;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, atlas.size, atlas.size, atlas.layers, 0, gl.RGBA, gl.UNSIGNED_BYTE, atlas.pixels);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);

    // ein Indexpuffer für alle Vierecke aller Teilstücke
    const idx = new Uint32Array(MAX_QUADS * 6);
    for (let q = 0, i = 0; q < MAX_QUADS; q += 1, i += 6) {
      const b = q * 4;
      idx[i] = b; idx[i + 1] = b + 1; idx[i + 2] = b + 2; idx[i + 3] = b; idx[i + 4] = b + 2; idx[i + 5] = b + 3;
    }
    const ibo = gl.createBuffer();
    gpu.buffers += 1;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
    gpuBytes += idx.byteLength + atlas.pixels.byteLength;
    g = { prog, u, sky, tex, ibo };
    if (boxes) boxes.restore(gl); else boxes = createBoxLayer(gl);
  }
  initGL();

  function upload(data, quads) {
    if (!quads) return null;
    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    gpu.vaos += 1; gpu.buffers += 1;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.UNSIGNED_BYTE, false, STRIDE, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 1, gl.UNSIGNED_BYTE, STRIDE, 3);
    gl.enableVertexAttribArray(2); gl.vertexAttribIPointer(2, 1, gl.UNSIGNED_BYTE, STRIDE, 4);
    gl.enableVertexAttribArray(3); gl.vertexAttribIPointer(3, 1, gl.UNSIGNED_SHORT, STRIDE, 6);
    gl.enableVertexAttribArray(4); gl.vertexAttribIPointer(4, 1, gl.UNSIGNED_BYTE, STRIDE, 5);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ibo);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gpuBytes += data.byteLength;
    return { vao, vbo, quads, bytes: data.byteLength };
  }
  function freePart(part) {
    if (!part) return;
    if (!lost) { gl.deleteVertexArray(part.vao); gl.deleteBuffer(part.vbo); }
    gpu.vaos -= 1; gpu.buffers -= 1;
    gpuBytes -= part.bytes;
  }
  function freeChunkGpu(c) {
    if (!c.gpu) return;
    freePart(c.gpu.opaque);
    freePart(c.gpu.transparent);
    c.gpu = null;
  }
  function uploadChunk(c) {
    freeChunkGpu(c);
    if (!c.cpu || lost || disposed) return;
    c.gpu = { opaque: upload(c.cpu.opaque, c.quads.opaque), transparent: upload(c.cpu.transparent, c.quads.transparent) };
  }

  // ---------- Wasser ----------
  const cellKey = (x, y, z) => ((x + 32768) * 65536 + (y + 32768)) * 65536 + (z + 32768);
  const levelOf = (x, y, z) => levels.get(cellKey(x, y, z)) || 0;
  /** Liegt der Punkt in einer Wasserzelle und unter ihrem Wasserstand? Mit Wasser darüber ist die Zelle voll. */
  function inWater([x, y, z]) {
    const cy = Math.floor(y), level = levelOf(Math.floor(x), cy, Math.floor(z));
    return level > 0 && (levelOf(Math.floor(x), cy + 1, Math.floor(z)) > 0 || y - cy < waterHeight(level));
  }
  function uploadWater(w) {
    if (w.gpu) { freePart(w.gpu); w.gpu = null; }
    if (!w.cpu || !w.quads || lost || disposed || !g) return;
    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    gpu.vaos += 1; gpu.buffers += 1;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, w.cpu, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, WATER_STRIDE, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, WATER_STRIDE, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ibo);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gpuBytes += w.cpu.byteLength;
    w.gpu = { vao, vbo, quads: w.quads, bytes: w.cpu.byteLength };
  }
  function rebuildWater(w) {
    const r = buildWater(w.cells, w.pos, { levelOf, lightOf: rawLight });
    if (w.cpu) cpuBytes -= w.cpu.byteLength;
    w.cpu = r.quads ? r.data : null;
    if (w.cpu) cpuBytes += w.cpu.byteLength;
    w.quads = r.quads;
    w.faces = r.faces;
    w.dirty = false;
    uploadWater(w);
  }
  function markWater(pos) {
    for (const [dx, dy, dz] of [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const w = water.get(keyOf([pos[0] + dx, pos[1] + dy, pos[2] + dz]));
      if (w) w.dirty = true;
    }
  }
  function dropWater(key) {
    const w = water.get(key);
    if (!w) return;
    for (const c of w.cells) levels.delete(cellKey(c.pos[0], c.pos[1], c.pos[2]));
    if (w.gpu) { freePart(w.gpu); w.gpu = null; }
    if (w.cpu) cpuBytes -= w.cpu.byteLength;
    water.delete(key);
  }
  function setWater(chunkPos, cells) {
    if (disposed || !Array.isArray(chunkPos) || chunkPos.length !== 3) return;
    const pos = [chunkPos[0] | 0, chunkPos[1] | 0, chunkPos[2] | 0];
    const key = keyOf(pos);
    dropWater(key);
    const list = [];
    const seen = new Set();
    for (const c of Array.isArray(cells) ? cells : []) {
      const p = c?.pos;
      const level = Number(c?.level);
      if (!Array.isArray(p) || p.length !== 3 || !p.every(Number.isInteger) || !(level >= 1)) continue;
      const k = cellKey(p[0], p[1], p[2]);
      if (seen.has(k)) continue;
      seen.add(k);
      list.push({ pos: [p[0], p[1], p[2]], level: Math.min(8, level) });
      levels.set(k, Math.min(8, level));
    }
    if (list.length) water.set(key, { pos, origin: [pos[0] * SIZE, pos[1] * SIZE, pos[2] * SIZE], cells: list, cpu: null, quads: 0, faces: null, gpu: null, dirty: true, dist: 0 });
    markWater(pos);
  }

  // ---------- Ergebnisse übernehmen ----------
  function deliver(job, r) {
    const c = chunks.get(job.key);
    if (disposed || !c || c.ticket !== job.ticket) { count$.discarded += 1; return; }
    const opaque = packMesh(r.opaque, atlas.layerOf, count, glow, seasonKinds);
    const transparent = packMesh(r.transparent, atlas.layerOf, count, glow, seasonKinds);
    if (c.cpu) cpuBytes -= c.cpu.opaque.byteLength + c.cpu.transparent.byteLength;
    c.cpu = { opaque, transparent };
    cpuBytes += opaque.byteLength + transparent.byteLength;
    c.quads = { opaque: r.opaque.quads, transparent: r.transparent.quads };
    c.faces = r.faces;
    c.shown = job.jobId;
    count$.meshed += 1;
    uploadChunk(c);
  }

  // ---------- Worker ----------
  function startWorker() {
    try {
      worker = createWorker();
      if (!worker || typeof worker.postMessage !== 'function') throw new Error('kein Worker');
      worker.onmessage = (e) => onAnswer(e.data);
      worker.onerror = (e) => { e?.preventDefault?.(); fallback('Worker lädt nicht'); };
      worker.onmessageerror = () => fallback('Worker-Nachricht unlesbar');
      worker.postMessage({ type: 'init', materials });
      mode = 'worker';
    } catch (err) {
      try { worker?.terminate?.(); } catch { /* egal */ }
      worker = null;
      mode = 'main';
      why = String(err?.message || err);
    }
  }
  function fallback(reason) {
    if (mode !== 'worker') return;
    clearTimeout(watchdog); watchdog = 0;
    try { worker.terminate(); } catch { /* egal */ }
    worker = null;
    mode = 'main';
    why = reason;
    // was beim Worker lag, rechnet jetzt der Hauptfaden – sofern es noch gilt und nicht schon ersetzt ist
    const again = [...inFlight.values()].sort((a, b) => a.ticket - b.ticket);
    inFlight.clear();
    for (const c of chunks.values()) c.flying = 0;
    const merged = new Map();
    for (const job of again) {
      const c = chunks.get(job.key);
      if (c && c.ticket === job.ticket && !queue.has(job.key)) merged.set(job.key, job);
    }
    for (const [k, job] of queue) merged.set(k, job);
    queue.clear();
    for (const [k, job] of merged) queue.set(k, job);
    pump();
  }
  function onAnswer(msg) {
    if (disposed || !msg) return;
    if (msg.type === 'ready') { ready = true; clearTimeout(watchdog); watchdog = 0; return; }
    heard = { at: performance.now(), drawn };
    const job = inFlight.get(msg.ticket);
    if (!job) return;
    inFlight.delete(msg.ticket);
    const c = chunks.get(job.key);
    if (c && c.flying > 0) c.flying -= 1;
    ready = true;
    clearTimeout(watchdog); watchdog = 0;
    if (msg.type === 'error') { count$.errors += 1; console.warn(`[glimmer] Mesh-Auftrag ${job.key} gescheitert: ${msg.error}`); }
    else deliver(job, msg);
    pump();
  }
  /**
   * Schweigt der Worker zum ältesten offenen Auftrag, übernimmt der Hauptfaden. Bilder zählen mit, damit Zeit im Hintergrund nichts auslöst.
   * Solange andere Antworten kommen, arbeitet er noch und ist nur langsam.
   */
  function listen() {
    const oldest = mode === 'worker' ? inFlight.values().next().value : null;
    if (oldest && performance.now() - Math.max(oldest.sent.at, heard.at) > workerSilence && drawn - Math.max(oldest.sent.drawn, heard.drawn) >= 60) fallback('Worker antwortet nicht');
  }
  function shift() {
    const first = queue.entries().next().value;
    queue.delete(first[0]);
    return first[1];
  }
  /** Erster wartender Auftrag, dessen Teilstück noch Platz beim Worker hat (höchstens PER_CHUNK gleichzeitig). */
  function nextForWorker() {
    for (const [key, job] of queue) {
      const c = chunks.get(key);
      if (c && c.flying >= PER_CHUNK) continue;
      queue.delete(key);
      return job;
    }
    return null;
  }
  function pump() {
    if (disposed) return;
    if (mode === 'worker') {
      while (inFlight.size < maxInFlight && queue.size) {
        const job = nextForWorker();
        if (!job) break;
        job.sent = { at: performance.now(), drawn };
        inFlight.set(job.ticket, job);
        const c = chunks.get(job.key);
        if (c) c.flying += 1;
        worker.postMessage({ type: 'mesh', ticket: job.ticket, chunkPos: job.chunkPos, jobId: job.jobId, blocks: job.blocks, light: job.light });
        if (!ready && !watchdog) watchdog = setTimeout(() => { watchdog = 0; if (!ready) fallback('Worker antwortet nicht'); }, workerTimeout);
      }
      return;
    }
    if (mode === 'main' && !mainTimer && queue.size) mainTimer = setTimeout(runMain, 0);
  }
  function runMain() {
    mainTimer = 0;
    if (disposed || mode !== 'main') return;
    const t0 = performance.now();
    while (queue.size && performance.now() - t0 < mainBudgetMs) {
      const job = shift();
      try { deliver(job, buildMesh(job, materials)); } catch (err) { count$.errors += 1; console.warn(`[glimmer] Mesh-Auftrag ${job.key} gescheitert: ${err?.message || err}`); }
    }
    pump();
  }
  startWorker();

  // ---------- Kontextverlust ----------
  function onLost(e) {
    if (disposed) return;
    e.preventDefault();                     // nur dann gibt der Browser den Kontext zurück
    lost = true;
    count$.contextLosses += 1;
    for (const c of chunks.values()) freeChunkGpu(c);
    for (const w of water.values()) { if (w.gpu) freePart(w.gpu); w.gpu = null; }
    g = null;
    wprog = null;
    boxes?.lose();
    gpu.buffers = gpu.vaos = gpu.textures = gpu.programs = 0;
    gpuBytes = 0;
    for (const job of captures.splice(0)) job.reject(new Error('renderer: Grafik verloren'));
    onContext('lost');
  }
  function onRestored() {
    if (disposed) return;
    lost = false;
    try {
      initGL();
      for (const c of chunks.values()) uploadChunk(c);
      for (const w of water.values()) uploadWater(w);
    } catch (err) {
      console.error('[glimmer] Grafik ließ sich nicht wiederherstellen', err);
      lost = true;                          // nichts zeichnen, nichts hochladen, Aufnahmen ablehnen
      g = null;
      onContext('failed');
      return;
    }
    onContext('restored');
  }
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  // ---------- Zeichnen ----------
  const planes = new Float32Array(24);
  const visible = [];
  const frame = {
    viewProj: null, eye: [0, 0, 0], fog: [0.6, 0.78, 0.95], fogNear: fogFar * 0.45, fogFar, fogMax: 0.92, fogEven: 0, skyLight: 1, minLight,
    amb: [1, 1, 1], inSight: null, lights: new Float32Array(MAX_LIGHTS * 4), strengths: new Float32Array(MAX_LIGHTS), lightCount: 0,
    blocks, later: [], view: null, skyC: [1, 1, 1], rawAt: null,
  };
  let skyC = [1, 1, 1];
  const captures = [];               // offene Aufnahmen: { maxWidth, resolve, reject }

  function extractPlanes(m) {
    // Zeilen der Matrix (spaltenweise gespeichert): r_i = (m[i], m[4+i], m[8+i], m[12+i])
    const rows = [0, 1, 2].map((i) => [m[i], m[4 + i], m[8 + i], m[12 + i]]);
    const w = [m[3], m[7], m[11], m[15]];
    let k = 0;
    for (const r of rows) {
      for (const s of [1, -1]) {
        planes[k] = w[0] + s * r[0]; planes[k + 1] = w[1] + s * r[1]; planes[k + 2] = w[2] + s * r[2]; planes[k + 3] = w[3] + s * r[3];
        k += 4;
      }
    }
  }
  function inView(o) {
    for (let k = 0; k < 24; k += 4) {
      const a = planes[k], b = planes[k + 1], c = planes[k + 2], d = planes[k + 3];
      if (a * (a > 0 ? o[0] + SIZE : o[0]) + b * (b > 0 ? o[1] + SIZE : o[1]) + c * (c > 0 ? o[2] + SIZE : o[2]) + d < 0) return false;
    }
    return true;
  }

  /** Berührt eine Kugel den Bildausschnitt? */
  function inSight(p, r) {
    for (let k = 0; k < 24; k += 4) {
      const a = planes[k], b = planes[k + 1], c = planes[k + 2];
      if (a * p[0] + b * p[1] + c * p[2] + planes[k + 3] < -r * Math.hypot(a, b, c)) return false;
    }
    return true;
  }

  /** Lichtwert einer Zelle aus dem zuletzt eingereichten Feld ihres Teilstücks: Himmel · 16 + lokal. */
  function rawLight(x, y, z) {
    const cx = Math.floor(x / SIZE), cy = Math.floor(y / SIZE), cz = Math.floor(z / SIZE);
    const c = chunks.get(`${cx},${cy},${cz}`);
    if (!c?.light) return 0xf0;
    const v = c.light[padIndex(x - cx * SIZE, y - cy * SIZE, z - cz * SIZE)];
    return frame.fogEven ? (v & 0xf0) | Math.round((v & 15) * (1 - 0.85 * frame.fogEven)) : v;      // dichter Nebel schluckt den Schein der Laternen
  }
  /** Bis zu MAX_LIGHTS Punktlichter, die nächsten zur Kamera zuerst, in die Uniform-Felder. */
  function pickLights(lights, eye) {
    frame.lightCount = 0;
    if (!Array.isArray(lights) || !lights.length) return;
    const ok = lights.filter((l) => Array.isArray(l?.pos) && l.pos.length === 3 && l.pos.every(Number.isFinite) && l.radius > 0 && l.strength > 0);
    const d2 = (l) => (l.pos[0] - eye[0]) ** 2 + (l.pos[1] - eye[1]) ** 2 + (l.pos[2] - eye[2]) ** 2;
    ok.sort((a, b) => d2(a) - d2(b));
    const n = Math.min(MAX_LIGHTS, ok.length);
    for (let i = 0; i < n; i += 1) {
      const l = ok[i];
      frame.lights.set([l.pos[0], l.pos[1], l.pos[2], l.radius], i * 4);
      frame.strengths[i] = Math.min(1, l.strength);
    }
    frame.lightCount = n;
  }

  function drawSky(sky, cam, w, h, now, look = null) {
    const su = g.sky.u;
    const fov = cam.fovY || 1.2;
    const t = Math.tan(fov / 2);
    const yaw = cam.yaw || 0, pitch = cam.pitch || 0;
    const r = right(yaw), off = t * (w / h) * (cam.shift ?? 0), f = forward(yaw, pitch);
    const up = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const horizon = frame.fog;
    let zenith = Array.isArray(sky?.zenith) ? sky.zenith : [horizon[0] * 0.72, horizon[1] * 0.84, horizon[2] * 0.97];
    if (look) zenith = weatherColor(zenith, look);
    const clear = look ? 1 - look.grey * 0.95 : 1;     // bedeckt: Sonne, Mond und Sterne verblassen
    gl.useProgram(g.sky.prog);
    gl.uniform3fv(su.uRight, r); gl.uniform3fv(su.uUp, up); gl.uniform3fv(su.uFwd, f.map((v, i) => v - r[i] * off));
    gl.uniform2f(su.uTan, t * (w / h), t);
    gl.uniform3fv(su.uHorizon, horizon); gl.uniform3fv(su.uZenith, zenith);
    gl.uniform3fv(su.uSunDir, Array.isArray(sky?.sun) ? sky.sun : [0, 1, 0]);
    gl.uniform3fv(su.uMoonDir, Array.isArray(sky?.moon) ? sky.moon : [0, 1, 0]);
    gl.uniform1f(su.uSun, Array.isArray(sky?.sun) ? clear : 0);
    gl.uniform1f(su.uMoon, Array.isArray(sky?.moon) ? clear : 0);
    gl.uniform1f(su.uStars, Number.isFinite(sky?.stars) ? Math.max(0, Math.min(1, sky.stars)) * clear : 0);
    gl.uniform1f(su.uTime, now % 3600);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  }

  function takeCaptures() {
    if (gl.isContextLost()) return;         // das Bild ist leer, onLost lehnt die Aufnahmen gleich ab
    const list = captures.splice(0);
    for (const job of list) {
      try {
        const cw = Math.min(canvas.width, Math.max(1, Math.floor(job.maxWidth)));
        const ch = Math.max(1, Math.round(canvas.height * cw / canvas.width));
        const out = document.createElement('canvas');
        out.width = cw; out.height = ch;
        out.getContext('2d').drawImage(canvas, 0, 0, cw, ch);
        out.toBlob((blob) => (blob ? job.resolve(blob) : job.reject(new Error('renderer: Aufnahme leer'))), 'image/png');
      } catch (err) { job.reject(err); }
    }
  }

  // ---------- Wetterteilchen (11.9) ----------
  const ih = (i, k) => {
    let h = Math.imul(i ^ Math.imul(k + 1, 0x27d4eb2d), 0x9e3779b1);
    h ^= h >>> 15; h = Math.imul(h, 0x85ebca77); h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  };
  const wrap = (v, lo, span) => lo + ((((v - lo) % span) + span) % span);
  /** Regen oder Schnee um die Kamera: an der Welt verankert (die Kamera läuft hindurch), nur wo skyOpen den Himmel frei meldet. */
  function particles(look, cam, now, skyOpen) {
    const snow = look.snow > 0;
    const n = snow ? look.snow : look.rain;
    const R = snow ? 12 : 14, H = snow ? 16 : 20;
    if (!rainBuf || rainBuf.length < n * INSTANCE_FLOATS) rainBuf = new Float32Array(n * INSTANCE_FLOATS);
    const e = cam.eye;
    const open = typeof skyOpen === 'function' ? skyOpen : null;
    const color = snow ? [0.96, 0.97, 1] : [0.7, 0.78, 0.92];
    const alpha = snow ? 0.92 : 0.38;
    const glowF = snow ? 0.35 : 0.25;
    const lean = snow ? 0 : 0.14;                                   // Regen fällt leicht schräg
    let k = 0;
    for (let i = 0; i < n; i += 1) {
      const speed = snow ? 1.1 + ih(i, 4) * 0.8 : 13 + ih(i, 4) * 5;
      let x = wrap(ih(i, 1) * 2 * R, e[0] - R, 2 * R);
      let z = wrap(ih(i, 2) * 2 * R, e[2] - R, 2 * R);
      const y = wrap(ih(i, 3) * H - now * speed, e[1] - H * 0.45, H);
      if (snow) { x += Math.sin(now * 1.1 + i) * 0.35; z += Math.cos(now * 0.9 + i * 1.3) * 0.35; }
      const dx = x - e[0], dy = y - e[1], dz = z - e[2];
      if (dx * dx + dy * dy + dz * dz < 0.8) continue;
      if (open && !open(Math.floor(x), Math.floor(y), Math.floor(z))) continue;
      const o = k * INSTANCE_FLOATS;
      const m = rainBuf;
      m.fill(0, o, o + 16);
      if (snow) {
        const s = 0.05 + ih(i, 5) * 0.035;
        m[o] = s; m[o + 5] = s; m[o + 10] = s;
      } else {
        const sx = 0.018, sy = 0.42 + ih(i, 5) * 0.2;
        m[o] = sx; m[o + 4] = lean * sy; m[o + 5] = sy; m[o + 10] = sx;
      }
      m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
      m[o + 16] = color[0]; m[o + 17] = color[1]; m[o + 18] = color[2]; m[o + 19] = alpha;
      m[o + 20] = 1; m[o + 21] = 0; m[o + 22] = glowF; m[o + 23] = 0;
      k += 1;
    }
    return { data: rainBuf, count: k };
  }

  // ---------- Wasser zeichnen ----------
  function drawWater(vp, e, now, sky, look) {
    for (const w of water.values()) if (w.dirty) rebuildWater(w); else if (!w.gpu && w.cpu) uploadWater(w);
    const list = [];
    for (const w of water.values()) {
      if (!w.gpu || !inView(w.origin)) continue;
      const dx = w.origin[0] + 8 - e[0], dy = w.origin[1] + 8 - e[1], dz = w.origin[2] + 8 - e[2];
      w.dist = dx * dx + dy * dy + dz * dz;
      list.push(w);
    }
    if (!list.length) return 0;
    if (!wprog) wprog = program(WVS, WFS, ['uViewProj', 'uOrigin', 'uTime', 'uWater', 'uFog', 'uEye', 'uSkyC', 'uSunDir', 'uMin', 'uFogNear', 'uFogFar', 'uFogMax', 'uFogEven', 'uSun', 'uLP', 'uLS', 'uLN']);
    list.sort((a, b) => b.dist - a.dist);
    const u = wprog.u;
    gl.useProgram(wprog.prog);
    gl.uniformMatrix4fv(u.uViewProj, false, vp);
    gl.uniform1f(u.uTime, now % 3600);
    gl.uniform3fv(u.uWater, waterColor);
    gl.uniform3fv(u.uFog, frame.fog);
    gl.uniform3fv(u.uEye, e);
    gl.uniform3fv(u.uSkyC, skyC);
    gl.uniform3fv(u.uSunDir, Array.isArray(sky?.sun) ? sky.sun : [0, 1, 0]);
    gl.uniform1f(u.uSun, Array.isArray(sky?.sun) ? 1 - (look?.grey || 0) : 0);
    gl.uniform1f(u.uMin, minLight);
    gl.uniform1f(u.uFogNear, frame.fogNear);
    gl.uniform1f(u.uFogFar, frame.fogFar);
    gl.uniform1f(u.uFogMax, frame.fogMax); gl.uniform1f(u.uFogEven, frame.fogEven);
    gl.uniform4fv(u.uLP, frame.lights);
    gl.uniform1fv(u.uLS, frame.strengths);
    gl.uniform1i(u.uLN, frame.lightCount);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if (last.underwater) gl.disable(gl.CULL_FACE);     // dieselben Flächen von unten; über Wasser bleiben Rückseiten verborgen
    let tris = 0;
    for (const w of list) {
      gl.uniform3f(u.uOrigin, w.origin[0], w.origin[1], w.origin[2]);
      gl.bindVertexArray(w.gpu.vao);
      gl.drawElements(gl.TRIANGLES, w.gpu.quads * 6, gl.UNSIGNED_INT, 0);
      tris += w.gpu.quads * 2;
    }
    gl.bindVertexArray(null);
    gl.enable(gl.CULL_FACE);
    gl.depthMask(true); gl.disable(gl.BLEND);
    return tris;
  }

  function draw({ camera, actors = [], sky, time, marks = [], lights, props, weather, season, skyOpen } = {}) {
    if (disposed || lost || !g) return;
    const t0 = performance.now();
    drawn += 1;
    if (drawn % 60 === 0) listen();
    const cam = camera || { eye: [0, 2, 0], yaw: 0, pitch: 0, fovY: 1.2 };
    const w = canvas.width || 1, h = canvas.height || 1;
    const now = Number.isFinite(time) ? time : performance.now() / 1000;
    // Wetter (11.9): ohne weather genau wie bisher
    const look = weather && typeof weather === 'object' ? weatherLook(weather, { time: now, fogFar }) : null;
    let color = look ? weatherColor(sky?.color || [0.62, 0.8, 0.95], look) : sky?.color || [0.62, 0.8, 0.95];
    const skyLight = Number.isFinite(sky?.light) ? Math.max(0, Math.min(1, sky.light)) * (look ? look.dim : 1) : (look ? look.dim : 1);
    const tint = Array.isArray(sky?.tint) ? sky.tint : [1, 1, 1];
    skyC = [tint[0] * skyLight, tint[1] * skyLight, tint[2] * skyLight];
    if (look?.flash) skyC = skyC.map((v, i) => Math.min(1.3, v + look.flash * [0.6, 0.64, 0.75][i]));
    const seasonIdx = SEASONS.indexOf(season);
    last.weather = look ? look.kind : 'sun';
    last.flash = look ? look.flash : 0;
    const under = last.underwater = levels.size > 0 && inWater(cam.eye);
    if (under) color = waterColor.map((v) => v * skyLight * DIVE.dim);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.clearColor(color[0], color[1], color[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);

    const proj = perspective(cam.fovY || 1.2, w / h, 0.05, fogFar * 1.5, cam.shift ?? 0);
    const vp = mul(proj, viewMatrix(cam.eye, cam.yaw || 0, cam.pitch || 0));
    extractPlanes(vp);
    frame.viewProj = vp; frame.eye = cam.eye; frame.fog = color; frame.skyLight = skyLight;
    frame.fogNear = look ? look.near : fogFar * 0.45;
    frame.fogFar = look ? look.far : fogFar;
    frame.fogMax = look ? look.fogMax : 0.92;
    frame.fogEven = look ? look.even : 0;
    if (under) { frame.fogNear = DIVE.near; frame.fogFar = DIVE.far; frame.fogMax = DIVE.fogMax; frame.fogEven = 0; }
    frame.amb = [0, 1, 2].map((i) => Math.max(skyC[i], minLight));
    frame.inSight = inSight;
    frame.skyC = skyC;
    frame.rawAt = rawLight;
    frame.later.length = 0;
    frame.view = { eye: cam.eye, yaw: cam.yaw || 0, pitch: cam.pitch || 0, fovY: cam.fovY || 1.2, aspect: w / h };
    pickLights(lights, cam.eye);

    // 0 · Himmel; unter Wasser bleibt es bei der Dunstfarbe, mit der das Bild geleert ist
    if (!under) drawSky(sky, cam, w, h, now, look);

    visible.length = 0;
    const e = cam.eye;
    for (const c of chunks.values()) {
      if (!c.gpu || !inView(c.origin)) continue;
      const dx = c.origin[0] + 8 - e[0], dy = c.origin[1] + 8 - e[1], dz = c.origin[2] + 8 - e[2];
      c.dist = dx * dx + dy * dy + dz * dz;
      visible.push(c);
    }
    visible.sort((a, b) => a.dist - b.dist);

    let tris = under ? 0 : 1;        // Himmel
    const u = g.u;
    const begin = (opaque) => {
      gl.useProgram(g.prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, g.tex);
      gl.uniform1i(u.uTex, 0);
      gl.uniformMatrix4fv(u.uViewProj, false, vp);
      gl.uniform3fv(u.uSkyC, skyC);
      gl.uniform1f(u.uMin, minLight);
      gl.uniform3fv(u.uFog, color);
      gl.uniform3fv(u.uEye, e);
      gl.uniform1f(u.uFogNear, frame.fogNear);
      gl.uniform1f(u.uFogFar, frame.fogFar);
      gl.uniform1f(u.uFogMax, frame.fogMax); gl.uniform1f(u.uFogEven, frame.fogEven);
      gl.uniform1f(u.uOpaque, opaque ? 1 : 0);
      gl.uniform4fv(u.uLP, frame.lights);
      gl.uniform1fv(u.uLS, frame.strengths);
      gl.uniform1i(u.uLN, frame.lightCount);
      gl.uniform1i(u.uSeason, seasonIdx);
    };
    const part = (c, p) => {
      gl.uniform3f(u.uOrigin, c.origin[0], c.origin[1], c.origin[2]);
      gl.bindVertexArray(p.vao);
      gl.drawElements(gl.TRIANGLES, p.quads * 6, gl.UNSIGNED_INT, 0);
      tris += p.quads * 2;
    };

    // 1 · undurchsichtig, nah → fern (Ausschnitte wie Zaun und Laub schreiben hier Tiefe)
    begin(true);
    for (const c of visible) if (c.gpu.opaque) part(c, c.gpu.opaque);
    gl.bindVertexArray(null);

    // 2 · Figuren, Rahmen und feste Teile der Marken; Durchscheinendes und Leuchtpunkte warten in frame.later
    if (actors?.length) tris += boxes.drawActors(actors, frame, now);
    const solid = [];
    if (marks?.length) {
      const opts = { blocks, time: now, eye: e };
      for (const m of marks) {
        for (const p of markParts(m, opts)) ((p.alpha ?? 1) < 1 || p.xray || p.add ? frame.later : solid).push(p);
      }
    }
    if (solid.length) tris += boxes.drawBoxes(solid, frame);
    // 2a · Hof: Pflanzen, Tiere und Stationen in wenigen Instanzaufrufen; Durchscheinendes und Leuchten folgen in 4
    let pr = null;
    if (Array.isArray(props) && props.length) {
      pr = boxes.drawProps(props, frame, now);
      tris += pr.tris;
    }
    last.props = Array.isArray(props) ? props.length : 0;
    // 2b · Wasser nach den festen Flächen, mit Tiefentest, ohne Tiefe zu schreiben, fern → nah
    if (water.size) tris += drawWater(vp, e, now, sky, look);

    // 3 · durchsichtig, fern → nah, ohne Tiefe zu schreiben
    let any = false;
    for (let i = visible.length - 1; i >= 0; i -= 1) {
      const c = visible[i];
      if (!c.gpu.transparent) continue;
      if (!any) {
        any = true;
        begin(false);
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      }
      part(c, c.gpu.transparent);
    }
    if (any) { gl.depthMask(true); gl.disable(gl.BLEND); }
    gl.bindVertexArray(null);

    // 4 · durchscheinende Marken mit Tiefentest, additives Leuchten mit Tiefentest, danach Leuchtpunkte durch Wände
    const propSoft = pr?.soft?.count ? pr.soft : null, propGlow = pr?.glow?.count ? pr.glow : null;
    const rain = !under && look && (look.rain || look.snow) ? particles(look, cam, now, skyOpen) : null;
    last.particles = rain ? rain.count : 0;
    if (frame.later.length || propSoft || propGlow || rain?.count) {
      const soft = [], glow = [], xray = [];
      for (const p of frame.later) (p.xray ? xray : p.add ? glow : soft).push(p);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      if (soft.length) tris += boxes.drawBoxes(soft, frame);
      if (propSoft) tris += boxes.drawInstances('soft', propSoft.data, propSoft.count, frame);
      if (rain?.count) tris += boxes.drawInstances('weather', rain.data, rain.count, frame);
      if (glow.length || propGlow) {
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        if (glow.length) tris += boxes.drawBoxes(glow, frame, { add: true });
        if (propGlow) tris += boxes.drawInstances('glow', propGlow.data, propGlow.count, frame, { add: true });
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      }
      if (xray.length) {
        gl.disable(gl.DEPTH_TEST);
        const plain = xray.filter((p) => !p.add), bright = xray.filter((p) => p.add);
        if (plain.length) tris += boxes.drawBoxes(plain, frame);
        if (bright.length) {
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
          tris += boxes.drawBoxes(bright, frame, { add: true });
        }
        gl.enable(gl.DEPTH_TEST);
      }
      gl.depthMask(true); gl.disable(gl.BLEND);
      frame.later.length = 0;
    }

    count$.triangles = tris;
    count$.lastMs = performance.now() - t0;
    count$.frameMs = count$.frameMs ? count$.frameMs * 0.9 + count$.lastMs * 0.1 : count$.lastMs;
    if (captures.length) takeCaptures();
  }

  function waterStats() {
    let cells = 0, quads = 0, meshes = 0;
    for (const w of water.values()) { cells += w.cells.length; quads += w.quads; if (w.gpu) meshes += 1; }
    return { chunks: water.size, meshes, cells, quads };
  }

  // ---------- Schnittstelle ----------
  return {
    submitChunk(input) {
      if (disposed || !input?.blocks || !input?.chunkPos) return;
      const pos = [input.chunkPos[0] | 0, input.chunkPos[1] | 0, input.chunkPos[2] | 0];
      const key = keyOf(pos);
      let c = chunks.get(key);
      if (!c) {
        c = { pos, origin: [pos[0] * SIZE, pos[1] * SIZE, pos[2] * SIZE], ticket: 0, jobId: null, shown: null, faces: null, cpu: null, gpu: null, quads: null, light: null, dist: 0, flying: 0 };
        chunks.set(key, c);
      }
      c.ticket = ++ticketSeq;
      c.jobId = input.jobId;
      if (queue.has(key)) count$.discarded += 1;       // wartender Auftrag wird ersetzt
      const light = input.light ? new Uint8Array(input.light) : new Uint8Array(input.blocks.length).fill(0xf0);
      if (c.light) cpuBytes -= c.light.byteLength;
      c.light = light;                                 // Lichtfeld für Figuren; der Worker erhält eine Kopie
      cpuBytes += light.byteLength;
      if (water.has(key)) water.get(key).dirty = true; // Wasser übernimmt das Licht seiner Zellen
      queue.set(key, { key, ticket: c.ticket, chunkPos: pos, jobId: input.jobId, blocks: new Uint16Array(input.blocks), light });
      pump();
    },
    dropChunk(chunkPos) {
      if (disposed || !chunkPos) return;
      const key = keyOf(chunkPos);
      queue.delete(key);
      const c = chunks.get(key);
      if (!c) return;
      freeChunkGpu(c);
      if (c.cpu) cpuBytes -= c.cpu.opaque.byteLength + c.cpu.transparent.byteLength;
      if (c.light) cpuBytes -= c.light.byteLength;
      chunks.delete(key);
    },
    /** Ist der zuletzt eingereichte Stand dieses Teilstücks gezeichnet? (Vorabladen in Szenen, technik.md 17.4) */
    settled(chunkPos) { const c = chunks.get(keyOf(chunkPos)); return !!c && c.shown !== null && c.shown === c.jobId; },
    draw,
    setWater,
    capture({ maxWidth = 1600 } = {}) {
      if (disposed) return Promise.reject(new Error('renderer: freigegeben'));
      if (lost || gl.isContextLost()) return Promise.reject(new Error('renderer: Grafik verloren'));
      return new Promise((resolve, reject) => captures.push({ maxWidth: Number(maxWidth) > 0 ? Number(maxWidth) : 1600, resolve, reject }));
    },
    lightAt(x, y, z) {
      const v = rawLight(Math.floor(x), Math.floor(y), Math.floor(z));
      return { sky: v >> 4, local: v & 15 };
    },
    resize(width, height, dpr = 1) {
      if (disposed) return;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
    },
    setFog(far) { if (far > 0) fogFar = far; },
    stats() {
      let meshes = 0;
      for (const c of chunks.values()) if (c.cpu) meshes += 1;
      return {
        chunks: meshes, pendingJobs: queue.size + inFlight.size, triangles: count$.triangles, frameMs: count$.frameMs,
        mode, why, queued: queue.size, inFlight: inFlight.size, discarded: count$.discarded, meshed: count$.meshed, errors: count$.errors,
        gpu: { ...gpu, boxes: boxes ? boxes.objects() : 0 }, gpuBytes, cpuBytes, contextLosses: count$.contextLosses, disposed,
        water: waterStats(), props: last.props, particles: last.particles, weather: last.weather, underwater: last.underwater,
      };
    },
    mode: () => mode,
    meshOf(chunkPos) {
      const c = chunks.get(keyOf(chunkPos || []));
      if (!c || !c.cpu) return null;
      return { jobId: c.shown, faces: { ...c.faces }, quads: { ...c.quads } };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      clearTimeout(watchdog); watchdog = 0;
      clearTimeout(mainTimer); mainTimer = 0;
      if (worker) {
        worker.onmessage = worker.onerror = worker.onmessageerror = null;
        try { worker.terminate(); } catch { /* egal */ }
        worker = null;
      }
      mode = 'off';
      queue.clear();
      inFlight.clear();
      for (const c of chunks.values()) freeChunkGpu(c);
      chunks.clear();
      for (const w of water.values()) { if (w.gpu) freePart(w.gpu); w.gpu = null; }
      water.clear();
      levels.clear();
      cpuBytes = 0;
      if (g && !lost) {
        gl.deleteProgram(g.prog); gl.deleteProgram(g.sky.prog); gl.deleteTexture(g.tex); gl.deleteBuffer(g.ibo);
        if (wprog) gl.deleteProgram(wprog.prog);
      }
      g = null;
      wprog = null;
      rainBuf = null;
      gpu.programs = gpu.textures = 0;
      gpu.buffers = Math.max(0, gpu.buffers - 1);
      gpuBytes = 0;
      boxes?.dispose();
      for (const job of captures.splice(0)) job.reject(new Error('renderer: freigegeben'));
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      gl = null;
    },
  };
}
