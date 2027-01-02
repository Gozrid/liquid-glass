// 1i-licht-mess.mjs — Hilfen der Lichtprobe (1i-licht.mjs): Prüfhaken der Partie, Gehen mit echten Tasten, Bildprobe im
// echten Spielfenster. Keine eigene Testseite: alles läuft in der Glimmertal-App, die der Store installiert hat.
//
// Bildprobe: Ein requestAnimationFrame, den die Prüfung anmeldet, läuft im selben Bildtakt nach dem Bild der Partie (die
// Partie meldet ihr nächstes Bild schon zu Beginn des vorigen an). Dort ist die Zeichenfläche noch gefüllt. Die Kamera dieses
// Bilds liefert debug.view(), projiziert wird mit perspective/viewMatrix aus render/camera.js wie im Renderer.

import { sleep } from '../lib.mjs';

export const WIN = '.win[data-app="glimmer"]';

/** fn(debug, arg) in der Seite; debug = Prüfhaken der laufenden Partie. null, wenn keine Partie läuft. */
export const dbg = (p, fn, arg) => p.page.evaluate(([src, a]) => {
  const d = document.querySelector('.win[data-app="glimmer"] .glim')?._glimmer?.session?.play?.debug;
  return d ? new Function('d', 'arg', `return (${src})(d, arg)`)(d, a) : null;
}, [fn.toString(), arg]);
/** fn(session, arg) in der Seite. */
export const ses = (p, fn, arg) => p.page.evaluate(([src, a]) => {
  const s = document.querySelector('.win[data-app="glimmer"] .glim')?._glimmer?.session;
  return s ? new Function('s', 'arg', `return (${src})(s, arg)`)(s, a) : null;
}, [fn.toString(), arg]);
export async function until(p, fn, arg, timeout = 8000) {
  const end = Date.now() + timeout;
  for (;;) {
    const v = await dbg(p, fn, arg).catch(() => null);
    if (v || Date.now() > end) return v;
    await sleep(50);
  }
}
export const frames = (p, n = 3) => p.page.evaluate((k) => new Promise((r) => { const step = () => (k-- > 0 ? requestAnimationFrame(step) : r()); step(); }), n);

// ---------- Startmenü, Lobby ----------
const area = (f) => `${WIN} .glim-lobby textarea[data-field="${f}"]`;
const btn = (a) => `${WIN} .glim-lobby button[data-act="${a}"]`;
/** Legt eine Gabe oder den Formstab ab, wie eine Spielerin mit Esc (Korrekturen B24): Erst das nächste Esc öffnet dann das Menü. */
export async function handFree(p) {
  if (!await dbg(p, (d) => !!(d.gift().gift || d.gift().form))) return;
  await p.page.keyboard.press('Escape');
  await until(p, (d) => !d.gift().gift && !d.gift().form);
}
export const way = (w) => `${WIN} [data-way="${w}"]`;
export const stateIs = (p, want, timeout = 20000) => p.page.waitForFunction(([w, s]) => s.includes(document.querySelector(`${w} .glim`)?.dataset.state), [WIN, [].concat(want)], { timeout }).then(() => true, () => false);
export async function newWorld(p, name) {
  await p.page.click(way('open'));
  await p.page.fill(`${WIN} [data-field="world-name"]`, name);
  await p.page.click(`${WIN} [data-act="create"]`);
}
async function code(p, f) {
  await p.page.waitForFunction((sel) => /=\s*$/.test(document.querySelector(sel)?.value || ''), area(f), { timeout: 20000 });
  return p.page.inputValue(area(f));
}
/** Codes über die Lobby tauschen, bis beide spielen. router (router.mjs): Der ganze Verkehr läuft über ihn und lässt sich trennen. */
export async function connect(host, guest, router = null) {
  const via = (kind, text) => (router ? router[kind](text) : text);
  const invite = await via('invite', await code(host, 'invite'));
  const t0 = Date.now();
  await guest.page.fill(area('invite'), invite);
  await guest.page.click(btn('join'));
  const answer = await via('answer', await code(guest, 'answer'));
  await host.page.fill(area('answer'), answer);
  await host.page.click(btn('connect'));
  const ok = (await Promise.all([stateIs(host, 'playing'), stateIs(guest, 'playing')])).every(Boolean);
  return { ok, ms: Date.now() - t0 };
}
export const head = (p) => ses(p, (s) => s.net?.head || null);
export const sameHead = (a, b) => !!a && !!b && a.worldId === b.worldId && a.rev === b.rev && a.hash === b.hash;
/**
 * Laufender Stand der Partie auf diesem Gerät: Welt, Revision und Fingerabdruck des bestätigten Stands der Simulation.
 * head() nennt dagegen den Kopf des letzten Abgleichs oder Schnappschusses und bleibt während des Spielens stehen.
 */
export const liveHead = (p) => ses(p, async (s) => {
  const st = s.play?.debug?.sim.readState();
  return st && s.net?.store ? { worldId: st.worldId, rev: st.rev, hash: await s.net.store.hash(st) } : null;
});
/** Wartet, bis beide Geräte denselben laufenden Stand tragen (das Gastgerät folgt mit kurzer Verzögerung). → Kopf oder null */
export async function sameLive(a, b, timeout = 6000) {
  const end = Date.now() + timeout;
  for (;;) {
    const [ha, hb] = [await liveHead(a), await liveHead(b)];
    if (sameHead(ha, hb)) return ha;
    if (Date.now() > end) return null;
    await new Promise((r) => setTimeout(r, 120));
  }
}
export const loaded = (p) => until(p, (d) => { const s = d.stats(); return s.queued === 0 && s.pendingJobs === 0 && s.chunks > 100 ? s : null; }, null, 25000);

// ---------- Gehen mit echten Tasten ----------
/**
 * Hält den Kurs in der Seite selbst, Bild für Bild, und lässt W genau dort los, wo der Weg es verlangt. Schaute nur die Prüfung von außen nach,
 * liefe die Figur unter Last nach dem Ziel weiter und auf schmalen Stegen ins Becken daneben (5I im Dämmermoor).
 * → 'nah' am Ziel · 'fest' ohne Fortschritt · 'versetzt', wenn eine Szene die Figur umgestellt hat · 'szene' läuft gerade · 'weiter'
 */
const glide = (p, to, far, pitch) => dbg(p, (d, [to, far, pitch]) => new Promise((resolve) => {
  const t0 = performance.now();
  let last = d.me().pos, best = Infinity, bestAt = t0;
  const end = (how) => { if (how !== 'weiter') window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w', bubbles: true })); resolve(how); };
  const frame = () => {
    const q = d.me()?.pos, now = performance.now();
    if (!q) return end('weiter');
    const dx = to[0] - q[0], dz = to[2] - q[2], dist = Math.hypot(dx, dz);
    if (Math.hypot(q[0] - last[0], q[2] - last[2]) > 3 && d.film?.().main) return end('versetzt');
    last = q;
    if (d.film?.().live) return end('szene');
    if (dist <= far) return end('nah');
    if (dist < best - 0.1) { best = dist; bestAt = now; }
    if (now - bestAt > 1500) return end('fest');
    if (now - t0 > 4000) return end('weiter');
    d.look(Math.atan2(-dx, -dz), pitch);
    requestAnimationFrame(frame);
  };
  frame();
}), [to, far, pitch]);

/**
 * Geht mit gehaltener W-Taste zur Stelle `to` (nur x und z zählen). Den Blick richtet die Prüfung über debug.look aus – das
 * entspricht dem Drehen mit der Maus. Mit gefangenem Zeiger geht das auch im kopflosen Browser verlässlich: echt.mjs. Kurz vor dem Ziel
 * geht sie in kurzen Tastenstößen. Kommt die Figur 1,5 s nicht voran, springt sie einmal (Leertaste).
 * → { ok, pos, ms, jumps, moved? }   moved: Eine Szene hat die Figur umgestellt, der Weg gilt nicht mehr
 */
export async function walkTo(p, to, { tol = 0.3, timeout = 25000, pitch = 0, guest = false } = {}) {
  const page = p.page;
  const t0 = Date.now();
  let down = false;
  let stuck = false;
  let best = Infinity;
  let bestAt = Date.now();
  let jumps = 0;
  let pos = null;
  let before = null;
  const settle = guest ? 260 : 90;
  try {
    for (;;) {
      const now = await dbg(p, (d) => ({ pos: d.me().pos, scenes: window.__lotse?.scenes.length ?? 0, live: !!d.film?.().live }));
      pos = now.pos;
      if (before && now.scenes !== before.scenes && Math.hypot(pos[0] - before.pos[0], pos[2] - before.pos[2]) > 2.2) return { ok: false, moved: true, pos, ms: Date.now() - t0, jumps };
      before = now;
      const dx = to[0] - pos[0];
      const dz = to[2] - pos[2];
      const dist = Math.hypot(dx, dz);
      if (dist < tol) break;
      if (now.live) {                             // Hände von den Tasten, bis sie vorbei ist: Die Leertaste würde eine Ankunft beenden
        if (down) { await page.keyboard.up('KeyW'); down = false; }
        if (!await until(p, (d) => !d.film().live && !d.film().main, null, 40000)) return { ok: false, pos, ms: Date.now() - t0, jumps };
        bestAt = Date.now();
        continue;
      }
      if (Date.now() - t0 > timeout) return { ok: false, pos, ms: Date.now() - t0, jumps };
      await dbg(p, (d, [y, pp]) => d.look(y, pp), [Math.atan2(-dx, -dz), pitch]);
      if (dist < best - 0.1) { best = dist; bestAt = Date.now(); }
      if (stuck) {
        if (down) { await page.keyboard.up('KeyW'); down = false; }
        await page.keyboard.down('Space');
        await page.keyboard.down('KeyW');
        await sleep(350);
        await page.keyboard.up('Space');
        await page.keyboard.up('KeyW');
        jumps += 1;
        stuck = false;
        bestAt = Date.now();
        continue;
      }
      const far = dist > (guest ? 1.1 : 0.7);
      if (far) {
        if (!down) { await page.keyboard.down('KeyW'); down = true; }
        const how = await glide(p, to, guest ? 1.1 : 0.7, pitch);
        if (how !== 'weiter') { await page.keyboard.up('KeyW'); down = false; }
        if (how === 'nah') await sleep(settle);
        stuck = how === 'fest';
        if (how === 'szene') continue;
        if (how === 'versetzt') return { ok: false, moved: true, pos: await dbg(p, (d) => d.me().pos), ms: Date.now() - t0, jumps };
      } else {
        if (down) { await page.keyboard.up('KeyW'); down = false; await sleep(settle); continue; }
        await page.keyboard.down('KeyW');
        await sleep(Math.max(25, Math.min(120, (dist / 4.3) * 1000 * 0.6)));
        await page.keyboard.up('KeyW');
        await sleep(settle);
        stuck = Date.now() - bestAt > 1500;       // auch dicht vor dem Ziel kann eine Stufe liegen
      }
    }
  } finally {
    if (down) await page.keyboard.up('KeyW');
  }
  await sleep(settle);
  pos = await dbg(p, (d) => d.me().pos);
  return { ok: true, pos, ms: Date.now() - t0, jumps };
}
/** Geht eine Folge von Wegpunkten ab. → { ok, pos, ms, jumps, at } */
export async function walkPath(p, points, opt = {}) {
  let ms = 0;
  let jumps = 0;
  let r = null;
  for (let i = 0; i < points.length; i++) {
    r = await walkTo(p, points[i], { ...opt, tol: i === points.length - 1 ? (opt.tol ?? 0.3) : 0.45 });
    ms += r.ms;
    jumps += r.jumps;
    if (!r.ok) return { ...r, ms, jumps, at: i };
  }
  return { ...r, ms, jumps, at: points.length };
}

// ---------- Bildprobe ----------
/**
 * Liest das nächste Bild der Partie und misst an Weltpunkten. points = { name: [x,y,z] } → {
 *   points: { name: { at: [px,py] | null, rgb, luma } }, black (Anteil fast schwarzer Pixel), stars (helle Punkte in der
 *   oberen Bildhälfte über dunklem Himmel), view, sky, lights, actors, w, h }
 */
export function probe(p, points = {}, { r = 4, boxes = [] } = {}) {
  return p.page.evaluate(async ([pts, rr, bx]) => {
    const cam = await import(new URL('assets/js/os/store/apps/glimmer/render/camera.js', document.baseURI).href);
    const d = document.querySelector('.win[data-app="glimmer"] .glim')._glimmer.session.play.debug;
    const canvas = document.querySelector('.win[data-app="glimmer"] .glim-play canvas');
    const shot = await new Promise((resolve) => requestAnimationFrame(() => {
      const c = document.createElement('canvas');
      c.width = canvas.width; c.height = canvas.height;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(canvas, 0, 0);
      resolve({ px: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height, scene: d.scene() });
    }));
    const { px, w, h, scene } = shot;
    const view = scene.view;
    const vp = cam.mul(cam.perspective(view.fovY || 1.2, w / h, 0.05, 168), cam.viewMatrix(view.eye, view.yaw || 0, view.pitch || 0));
    const project = (q) => {
      const x = vp[0] * q[0] + vp[4] * q[1] + vp[8] * q[2] + vp[12];
      const y = vp[1] * q[0] + vp[5] * q[1] + vp[9] * q[2] + vp[13];
      const ww = vp[3] * q[0] + vp[7] * q[1] + vp[11] * q[2] + vp[15];
      if (ww <= 0) return null;
      const at = [(x / ww * 0.5 + 0.5) * w, (1 - (y / ww * 0.5 + 0.5)) * h];
      return at[0] >= 0 && at[1] >= 0 && at[0] < w && at[1] < h ? at : null;
    };
    const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const mean = (x, y) => {
      const s = [0, 0, 0];
      let n = 0;
      for (let j = Math.round(y) - rr; j <= Math.round(y) + rr; j++) for (let i = Math.round(x) - rr; i <= Math.round(x) + rr; i++) {
        if (i < 0 || j < 0 || i >= w || j >= h) continue;
        const o = (j * w + i) * 4;
        s[0] += px[o]; s[1] += px[o + 1]; s[2] += px[o + 2]; n++;
      }
      return s.map((v) => Math.round((v / Math.max(1, n)) * 10) / 10);
    };
    // Bildrechtecke der gezeichneten Figuren: Ecken ihres Quaders projiziert (hinter der Kamera liegende Ecken zählen nicht)
    const rects = bx.map(([lo, hi]) => {
      const cs = [];
      for (const x of [lo[0], hi[0]]) for (const y of [lo[1], hi[1]]) for (const z of [lo[2], hi[2]]) {
        const pp = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
        if (pp <= 0.05) continue;
        const sx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12], sy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
        cs.push([(sx / pp * 0.5 + 0.5) * w, (1 - (sy / pp * 0.5 + 0.5)) * h]);
      }
      if (!cs.length) return null;
      return [Math.min(...cs.map((c) => c[0])), Math.min(...cs.map((c) => c[1])), Math.max(...cs.map((c) => c[0])), Math.max(...cs.map((c) => c[1]))].map(Math.round);
    });
    const covered = (at) => rects.some((q) => q && at[0] + rr >= q[0] && at[0] - rr <= q[2] && at[1] + rr >= q[1] && at[1] - rr <= q[3]);
    const out = {};
    for (const [name, q] of Object.entries(pts)) {
      const at = project(q);
      const rgb = at ? mean(at[0], at[1]) : null;
      out[name] = { at: at ? at.map((v) => Math.round(v)) : null, rgb, luma: rgb ? Math.round(luma(rgb) * 10) / 10 : null, hidden: at ? covered(at) : true };
    }
    let dark = 0;
    for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] < 6) dark++;
    // Sterne: einzelne helle Pixel in der oberen Bildhälfte, deren vier Nachbarn im Abstand 3 px dunkler Nachthimmel sind
    // (Helligkeit < 50, blau überwiegt). Kanten von Texturen am Tag zählen so nicht.
    const nightSky = (o) => luma([px[o], px[o + 1], px[o + 2]]) < 50 && px[o + 2] > px[o] + 10 && px[o + 2] > px[o + 1];
    let stars = 0;
    for (let y = 3; y < h / 2; y += 1) for (let x = 3; x < w - 3; x += 1) {
      const o = (y * w + x) * 4;
      if (luma([px[o], px[o + 1], px[o + 2]]) < 90) continue;
      if (nightSky(o - 12) && nightSky(o + 12) && nightSky(o - 3 * w * 4) && nightSky(o + 3 * w * 4)) stars++;
    }
    return { points: out, black: dark / (px.length / 4), stars, w, h, ...scene, rects, center: mean(w / 2, h / 2) };
  }, [points, r, boxes]);
}
export const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
export const dist3 = (a, b) => (a && b ? Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) : NaN);
/** HUD-Uhr: { label, day, night } aus der Anzeige. */
export const hudClock = (p) => p.page.evaluate((w) => {
  const c = document.querySelector(`${w} .glim-hud-clock`);
  return c ? { hidden: c.hidden, text: c.textContent, night: c.dataset.night, aria: c.getAttribute('aria-label') } : null;
}, WIN);
/** Quader, den eine gezeichnete Figur sicher einnimmt (Körper 0,6 breit und 1,8 hoch, dazu Arme, Haare, gehaltener Block). */
export const figBox = (pos) => [[pos[0] - 0.5, pos[1] - 0.05, pos[2] - 0.5], [pos[0] + 0.5, pos[1] + 2.1, pos[2] + 0.5]];
/** Quader um den abgestürzten Ballon (hof.js wreckProps, G6): Bis zum Schritt saat liegt er mit Hülle und Korb quer über dem Hofweg. */
export const wreckBox = ({ pos }) => [[pos[0] - 2, pos[1] - 0.05, pos[2] - 2], [pos[0] + 2, pos[1] + 0.9, pos[2] + 2]];
/**
 * Quader um ein leuchtendes Schrittziel (render/actors.js goalParts): Stein, Hof und Strahl wachsen mit dem Abstand zum Auge
 * und liegen über allem (xray). Ein Messpunkt dahinter zeigt den Schein statt des Bodens.
 */
export const goalBox = ({ pos, eye }) => {
  const s = Math.min(2.2, Math.max(0.2, Math.hypot(pos[0] - eye[0], pos[1] - eye[1], pos[2] - eye[2]) * 0.028));
  const beam = Math.min(1.1, Math.max(0.3, s * 3));
  return [[pos[0] - 2 * s, pos[1] - beam - s, pos[2] - 2 * s], [pos[0] + 2 * s, pos[1] + 2.4 * s, pos[2] + 2 * s]];
};
